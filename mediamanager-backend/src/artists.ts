import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { DrizzleQueryError, and, asc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { db } from './db/index.js';
import {
    albumTracksTable,
    albumsTable,
    artistsTable,
    idolsTable,
    keywordsTable,
    membersTable,
    youtubeChannelMembersTable,
    youtubeChannelsTable,
} from './db/schema.js';
import { findByArtistName } from './lib/artist-name.js';
import { averageRating } from './lib/average-rating.js';
import { estimateContractEnd } from './lib/contract-end.js';
import { storeChannelImage, youtubeChannelUrl, youtubeMusicUrl } from './lib/youtube-channel.js';
import { channelIdFromUrl, fetchYouTubeDataApiChannelId, fetchYouTubeDataApiChannelInfo } from './lib/youtube-data-api.js';
import { fetchDiscography, type YouTubeMusicRelease } from './lib/youtube-music.js';
import { MAX_URL_LENGTH, databaseId, dateOnly, idParams, jsonBody } from './lib/validation.js';
import { youtubeRateLimit } from './lib/rate-limit.js';
import { findRelatedArtists } from './lib/related-artists.js';
import { deleteUnusedSubscriptions } from './lib/subscriptions.js';
import { loadTaggedVideos } from './lib/tagged-videos.js';
import { countKeywords, findMemberInsights } from './lib/video-insights.js';
import { ImageDownloadError, downloadAndStoreImage, removeImage } from './lib/images.js';

const app = new Hono();
// Mounted at /idols (see app.ts).
export const idols = new Hono();
// Mounted at /members (see app.ts) to match openapi.yaml and the frontend.
// Inside the artists router these routes ended up at /artists/members/:id.
export const members = new Hono();

type Member = typeof membersTable.$inferSelect;
type Artist = typeof artistsTable.$inferSelect;

// Another artist the same idol belongs to, e.g. IVE for Wonyoung of IZ*ONE.
type OtherGroup = {
    artistId: number;
    artistName: string;
    memberName: string;
    isPast: boolean;
};

type YouTubeChannelInput = z.infer<typeof youtubeChannelSchema>;

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const artistSchema = z.object({
    name: z.string().trim().min(1).max(100),
    type: z.enum(['group', 'band', 'solo']).optional(),
    gender: z.enum(['female', 'male', 'mixed']).optional(),
    status: z.enum(['active', 'disbanded']).optional(),
    // undefined = keep the current date, e.g. when the edit dialog does not send it.
    debutDate: dateOnly.nullable().optional(),
    // undefined = keep the current value.
    isMusicOnly: z.boolean().optional(),
});

// Drizzle wraps every failed query in a DrizzleQueryError, so the Postgres error
// code is not on the error itself but on its cause.
function getPostgresErrorCode(error: unknown): string | undefined {
    if (!(error instanceof DrizzleQueryError)) {
        return undefined;
    }
    const cause = error.cause;
    if (cause && 'code' in cause && typeof cause.code === 'string') {
        return cause.code;
    }
    return undefined;
}

function isUniqueViolation(error: unknown): boolean {
    return getPostgresErrorCode(error) === '23505';
}

// Empty and duplicate aliases add nothing to the search, and neither does the name itself.
function cleanAliases(aliases: string[], name: string): string[] {
    const usefulAliases = aliases.filter((alias) => alias && alias.toLocaleLowerCase() !== name.toLocaleLowerCase());
    return [...new Set(usefulAliases)];
}

// Same as the column defaults in src/db/schema.ts.
const DEFAULT_IMAGE_FOCUS = { x: 50, y: 25 };

const memberSchema = z.object({
    name: z.string().trim().min(1).max(100),
    status: z.enum(['active', 'former']).optional(),
    aliases: z.array(z.string().trim().max(100)).max(20).default([]),
    // undefined = keep the current link, null = unlink from the idol.
    idolId: databaseId.nullable().optional(),
    // undefined = keep the current picture, null = remove it.
    imageSourceUrl: z.string().trim().max(MAX_URL_LENGTH)
        .pipe(z.url({ protocol: /^https?$/ }))
        .nullable()
        .optional(),
    // undefined = keep the current focus (or reset it when a new picture is downloaded).
    imageFocusX: z.number().int().min(0).max(100).optional(),
    imageFocusY: z.number().int().min(0).max(100).optional(),
}).transform((member) => ({ ...member, aliases: cleanAliases(member.aliases, member.name) }));

const idolSchema = z.object({
    name: z.string().trim().min(1).max(100),
});

function isForeignKeyViolation(error: unknown): boolean {
    return getPostgresErrorCode(error) === '23503';
}

// Lists the other memberships of the same idol, so the page can show what became of a member.
function findOtherGroups(member: Member, allMembers: Member[], artists: Artist[]): OtherGroup[] {
    if (member.idolId === null) {
        return [];
    }

    const otherGroups: OtherGroup[] = [];
    for (const other of allMembers) {
        if (other.idolId !== member.idolId || other.artistId === member.artistId) {
            continue;
        }
        const artist = artists.find((item) => item.id === other.artistId);
        if (!artist) {
            continue;
        }
        otherGroups.push({
            artistId: artist.id,
            artistName: artist.name,
            memberName: other.name,
            // The idol left it, or it disbanded.
            isPast: other.status === 'former' || artist.status === 'disbanded',
        });
    }
    return otherGroups;
}

function memberDatabaseError(context: Context, error: unknown) {
    if (isForeignKeyViolation(error)) {
        return context.json({ error: 'Idol not found.' }, 400);
    }
    // A member name is unique per artist (members_artist_name_unique).
    if (isUniqueViolation(error)) {
        return context.json({ error: 'This artist already has a member with this name.' }, 409);
    }
    // Everything else is handled by app.onError.
    throw error;
}

// The type decides which site the link belongs to, so each has its own schema.
const youtubeChannelSchema = z.discriminatedUnion('type', [
    z.object({
        url: youtubeChannelUrl,
        type: z.enum(['official', 'fan', 'member']),
        // Who runs a member channel. undefined = keep the current members.
        memberIds: z.array(databaseId).max(100).optional(),
    }),
    z.object({
        url: youtubeMusicUrl,
        type: z.literal('music'),
        memberIds: z.array(databaseId).max(100).optional(),
    }),
]);

// All fields are required: YouTube Music knows neither type, gender nor status, so the user chooses them.
const musicArtistSchema = z.object({
    url: youtubeMusicUrl,
    type: z.enum(['group', 'band', 'solo']),
    gender: z.enum(['female', 'male', 'mixed']),
    status: z.enum(['active', 'disbanded']),
});

// Which channel "Import releases" asks first: YouTube Music itself, then the official channel.
// Fan and member channels are no YouTube Music artist, so they go last.
function discographyOrder(type: string): number {
    if (type === 'music') {
        return 0;
    }
    if (type === 'official') {
        return 1;
    }
    return 2;
}

// Returns why the chosen members cannot run this channel, or null when they can.
async function findChannelMemberError(artistId: number, input: YouTubeChannelInput): Promise<string | null> {
    const memberIds = [...new Set(input.memberIds ?? [])];
    if (memberIds.length === 0) {
        return null;
    }
    if (input.type !== 'member') {
        return 'Only a channel of type "member" can have members.';
    }
    const artistMembers = await db
        .select({ id: membersTable.id })
        .from(membersTable)
        .where(and(eq(membersTable.artistId, artistId), inArray(membersTable.id, memberIds)));
    if (artistMembers.length !== memberIds.length) {
        return 'Channel members must belong to the artist of the channel.';
    }
    return null;
}

// Saves who runs the channel and returns the saved member ids.
async function saveChannelMembers(transaction: Transaction, channelId: number, input: YouTubeChannelInput): Promise<number[]> {
    if (input.type === 'member' && input.memberIds === undefined) {
        const current = await transaction
            .select({ memberId: youtubeChannelMembersTable.memberId })
            .from(youtubeChannelMembersTable)
            .where(eq(youtubeChannelMembersTable.channelId, channelId))
            .orderBy(asc(youtubeChannelMembersTable.memberId));
        return current.map((row) => row.memberId);
    }

    // Also when the type changed: only a member channel is run by members.
    await transaction.delete(youtubeChannelMembersTable).where(eq(youtubeChannelMembersTable.channelId, channelId));
    const memberIds = [...new Set(input.memberIds ?? [])].sort((a, b) => a - b);
    if (memberIds.length > 0) {
        await transaction.insert(youtubeChannelMembersTable).values(
            memberIds.map((memberId) => ({ channelId, memberId })),
        );
    }
    return memberIds;
}

function getYouTubeChannelUrlName(url: string): string {
    const path = new URL(url).pathname.replace(/\/+$/, '').replace(/\/videos$/i, '');
    const segments = decodeURIComponent(path).split('/').filter(Boolean);
    return segments.at(-1)!;
}

// YouTube names the channels it creates for music "Effie - Topic".
function withoutTopicSuffix(name: string): string {
    return name.replace(/ - Topic$/, '');
}

type YouTubeChannelDetails = { name: string; thumbnailUrl: string | null; youtubeChannelId: string | null };

// Name, thumbnail and id come from the Data API. Without it, name and id fall back to
// the URL and the channel simply has no thumbnail.
async function resolveYouTubeChannelDetails(input: YouTubeChannelInput): Promise<YouTubeChannelDetails> {
    try {
        const info = await fetchYouTubeDataApiChannelInfo(input.url);
        if (info) {
            return {
                name: info.name ? withoutTopicSuffix(info.name) : getYouTubeChannelUrlName(input.url),
                thumbnailUrl: info.thumbnailUrl,
                youtubeChannelId: info.id ?? channelIdFromUrl(input.url),
            };
        }
    } catch (error) {
        console.error('Could not retrieve YouTube channel details through the Data API; using the URL identifier:', error);
    }

    return { name: getYouTubeChannelUrlName(input.url), thumbnailUrl: null, youtubeChannelId: channelIdFromUrl(input.url) };
}

function databaseError(context: Context, error: unknown) {
    if (isUniqueViolation(error)) {
        return context.json({ error: 'An artist with this name already exists.' }, 409);
    }
    // Everything else is handled by app.onError.
    throw error;
}

async function findArtistChannel(artistId: number, url: string) {
    const [channel] = await db
        .select({ id: youtubeChannelsTable.id })
        .from(youtubeChannelsTable)
        .where(and(eq(youtubeChannelsTable.artistId, artistId), eq(youtubeChannelsTable.url, url)))
        .limit(1);
    return channel;
}

// The artist whose own page on YouTube or YouTube Music this is. Fan and member channels
// are left out: a member can have a solo career as an artist of their own.
async function findArtistByMusicUrl(musicUrl: string) {
    const { pathname } = new URL(musicUrl);
    const urls = [musicUrl, `https://www.youtube.com${pathname}/videos`].map((url) => url.toLowerCase());
    const [artist] = await db
        .select({ id: artistsTable.id })
        .from(artistsTable)
        .innerJoin(youtubeChannelsTable, eq(youtubeChannelsTable.artistId, artistsTable.id))
        .where(and(
            inArray(youtubeChannelsTable.type, ['music', 'official']),
            // Handles are the same in upper and lower case.
            inArray(sql`lower(${youtubeChannelsTable.url})`, urls),
        ))
        .limit(1);
    return artist;
}

async function findArtistByName(name: string) {
    const artists = await db.select({ id: artistsTable.id, name: artistsTable.name }).from(artistsTable).orderBy(asc(artistsTable.id));
    return findByArtistName(artists, name);
}

// The id lets the app offer "Go to artist" instead of a dead end.
function artistAlreadyAdded(context: Context, artistId: number) {
    return context.json({ error: 'This artist has already been added.', artistId }, 409);
}

// The id lets the app offer "Go to channel" instead of a dead end.
function channelAlreadyAdded(context: Context, channelId: number) {
    return context.json({ error: 'This YouTube channel has already been added to this artist.', channelId }, 409);
}

async function youtubeChannelDatabaseError(context: Context, error: unknown, artistId: number, url: string) {
    if (isUniqueViolation(error)) {
        const existing = await findArtistChannel(artistId, url);
        if (existing) {
            return channelAlreadyAdded(context, existing.id);
        }
    }
    // Everything else is handled by app.onError.
    throw error;
}

type Channel = typeof youtubeChannelsTable.$inferSelect;

// The picture of the artist's official channel, else of its music channel. Fan and member
// channels are not the artist itself.
function artistImageFile(channels: Channel[]): string | null {
    const withPicture = channels.filter((channel) => channel.imageFile !== null);
    const channel = withPicture.find((item) => item.type === 'official')
        ?? withPicture.find((item) => item.type === 'music');
    return channel?.imageFile ?? null;
}

type ArtistRating = { artistId: number | null; rating: number | null };

function ratingOfArtist(ratings: ArtistRating[], artistId: number): number | null {
    return averageRating(ratings.filter((item) => item.artistId === artistId));
}

function countOfArtist(items: Array<{ artistId: number | null }>, artistId: number): number {
    return items.filter((item) => item.artistId === artistId).length;
}

app.get('/', async (context) => {
    const [artists, members, youtubeChannels, channelMembers, videos, keywords, listenedAlbums, songRatings] = await Promise.all([
        db.select().from(artistsTable).orderBy(asc(artistsTable.name)),
        db.select().from(membersTable).orderBy(asc(membersTable.name)),
        db.select().from(youtubeChannelsTable).orderBy(asc(youtubeChannelsTable.name)),
        db.select().from(youtubeChannelMembersTable).orderBy(asc(youtubeChannelMembersTable.memberId)),
        loadTaggedVideos(),
        db.select({ name: keywordsTable.name, groups: keywordsTable.groups }).from(keywordsTable),
        db.select({ artistId: albumsTable.artistId }).from(albumsTable).where(eq(albumsTable.status, 'listened')),
        // Songs, not albums: every song counts the same, so a single does not weigh as much as a whole album.
        db.select({ artistId: albumsTable.artistId, rating: albumTracksTable.rating })
            .from(albumTracksTable)
            .innerJoin(albumsTable, eq(albumTracksTable.albumId, albumsTable.id))
            .where(and(eq(albumsTable.status, 'listened'), isNotNull(albumTracksTable.rating))),
    ]);
    // Only what is in the artist's collection counts, like in the app's lists (ADR 0041, 0049).
    const watchedVideos = videos.filter((video) => video.status === 'watched');

    return context.json({
        artists: artists.map((artist) => {
            const artistMembers = members
                .filter((member) => member.artistId === artist.id)
                .map((member) => ({
                    ...member,
                    otherGroups: findOtherGroups(member, members, artists),
                    ...findMemberInsights(member.id, videos, keywords),
                }));
            return {
                ...artist,
                videoCount: countOfArtist(watchedVideos, artist.id),
                releaseCount: countOfArtist(listenedAlbums, artist.id),
                videoRating: ratingOfArtist(watchedVideos, artist.id),
                musicRating: ratingOfArtist(songRatings, artist.id),
                keywords: countKeywords(watchedVideos.filter((video) => video.artistId === artist.id), keywords),
                contractEnd: estimateContractEnd(artist),
                imageFile: artistImageFile(youtubeChannels.filter((channel) => channel.artistId === artist.id)),
                members: artistMembers,
                relatedArtists: findRelatedArtists(artistMembers, artists),
                youtubeChannels: youtubeChannels
                    .filter((channel) => channel.artistId === artist.id)
                    .map((channel) => ({
                        ...channel,
                        memberIds: channelMembers
                            .filter((channelMember) => channelMember.channelId === channel.id)
                            .map((channelMember) => channelMember.memberId),
                    })),
            };
        }),
    });
});

// "Add artist": an artist saved only for its music (ADR 0043), with its page on YouTube Music.
app.post('/from-youtube-music', youtubeRateLimit, jsonBody(musicArtistSchema, 'Please provide the link of an artist on YouTube Music, a type, a gender and a status.'), async (context) => {
    const { url, ...input } = context.req.valid('json');

    // Before asking YouTube: a duplicate needs no details.
    const artistWithUrl = await findArtistByMusicUrl(url);
    if (artistWithUrl) {
        return artistAlreadyAdded(context, artistWithUrl.id);
    }

    let info;
    try {
        info = await fetchYouTubeDataApiChannelInfo(url);
    } catch (error) {
        console.error('Could not load the artist from the YouTube Data API:', error);
        return context.json({ error: 'Could not load the artist from YouTube.' }, 502);
    }
    // No name from the link instead, as for a channel: artists are never deleted (ADR 0003),
    // so a mistyped link would stay forever.
    if (!info?.name) {
        return context.json({ error: 'YouTube found no artist for this link.' }, 404);
    }

    const name = withoutTopicSuffix(info.name);
    const artistWithName = await findArtistByName(name);
    if (artistWithName) {
        return artistAlreadyAdded(context, artistWithName.id);
    }

    const imageFile = await storeChannelImage(info.thumbnailUrl);
    try {
        // Both or nothing: an artist without its channel could not import releases.
        const artist = await db.transaction(async (transaction) => {
            const [savedArtist] = await transaction.insert(artistsTable).values({ name, ...input, isMusicOnly: true }).returning();
            await transaction.insert(youtubeChannelsTable).values({
                artistId: savedArtist.id, name, url, type: 'music', imageFile, youtubeChannelId: info.id ?? channelIdFromUrl(url),
            });
            return savedArtist;
        });
        return context.json(artist, 201);
    } catch (error) {
        await removeImage(imageFile);
        // Added in the meantime, e.g. by a second click.
        const existing = isUniqueViolation(error) ? await findArtistByName(name) : undefined;
        if (existing) {
            return artistAlreadyAdded(context, existing.id);
        }
        throw error;
    }
});

// No UI for this on purpose: Claude imports full artists with their members from kprofiles profiles through this route.
// Artists are never deleted, because videos, albums, and members depend on them.
app.post('/', jsonBody(artistSchema, 'Please provide an artist name (1 to 100 characters).'), async (context) => {
    const input = context.req.valid('json');

    try {
        const [artist] = await db
            .insert(artistsTable)
            .values(input)
            .onConflictDoNothing()
            .returning();

        if (!artist) {
            return context.json({ error: 'An artist with this name already exists.' }, 409);
        }

        return context.json(artist, 201);
    } catch (error) {
        return databaseError(context, error);
    }
});

app.patch('/:id', idParams(['id'], 'Artist not found.'), jsonBody(artistSchema, 'Please provide an artist name (1 to 100 characters).'), async (context) => {
    const { id } = context.req.valid('param');

    const input = context.req.valid('json');
    try {
        const [artist] = await db
            .update(artistsTable)
            .set(input)
            .where(eq(artistsTable.id, id))
            .returning();

        if (!artist) {
            return context.json({ error: 'Artist not found.' }, 404);
        }
        return context.json(artist);
    } catch (error) {
        return databaseError(context, error);
    }
});

app.post('/:artistId/youtube-channels', idParams(['artistId'], 'Artist not found.'), youtubeRateLimit, jsonBody(youtubeChannelSchema, 'Please provide a valid YouTube channel URL and type.'), async (context) => {
    const { artistId } = context.req.valid('param');

    const input = context.req.valid('json');
    let imageFile: string | null = null;

    try {
        const [artist] = await db
            .select({ id: artistsTable.id })
            .from(artistsTable)
            .where(eq(artistsTable.id, artistId))
            .limit(1);
        if (!artist) {
            return context.json({ error: 'Artist not found.' }, 404);
        }
        // Before asking YouTube: a duplicate needs no details.
        const existing = await findArtistChannel(artistId, input.url);
        if (existing) {
            return channelAlreadyAdded(context, existing.id);
        }
        const memberError = await findChannelMemberError(artistId, input);
        if (memberError) {
            return context.json({ error: memberError }, 400);
        }

        const { name, thumbnailUrl, youtubeChannelId } = await resolveYouTubeChannelDetails(input);
        imageFile = await storeChannelImage(thumbnailUrl);

        const channel = await db.transaction(async (transaction) => {
            const [savedChannel] = await transaction
                .insert(youtubeChannelsTable)
                .values({ artistId, name, url: input.url, type: input.type, imageFile, youtubeChannelId })
                .returning();
            const memberIds = await saveChannelMembers(transaction, savedChannel.id, input);
            return { ...savedChannel, memberIds };
        });
        return context.json(channel, 201);
    } catch (error) {
        // E.g. the channel was added in the meantime: the new picture is not needed.
        await removeImage(imageFile);
        return youtubeChannelDatabaseError(context, error, artistId, input.url);
    }
});

app.patch('/youtube-channels/:id', idParams(['id'], 'YouTube channel not found.'), youtubeRateLimit, jsonBody(youtubeChannelSchema, 'Please provide a valid YouTube channel URL and type.'), async (context) => {
    const { id } = context.req.valid('param');

    const input = context.req.valid('json');

    const [existing] = await db
        .select({
            imageFile: youtubeChannelsTable.imageFile,
            artistId: youtubeChannelsTable.artistId,
            url: youtubeChannelsTable.url,
            youtubeChannelId: youtubeChannelsTable.youtubeChannelId,
        })
        .from(youtubeChannelsTable)
        .where(eq(youtubeChannelsTable.id, id))
        .limit(1);
    if (!existing) {
        return context.json({ error: 'YouTube channel not found.' }, 404);
    }
    const memberError = await findChannelMemberError(existing.artistId, input);
    if (memberError) {
        return context.json({ error: memberError }, 400);
    }

    const { name, thumbnailUrl, youtubeChannelId: loadedChannelId } = await resolveYouTubeChannelDetails(input);
    let youtubeChannelId = loadedChannelId;
    // YouTube not reachable: the same link still means the same channel.
    if (youtubeChannelId === null && input.url === existing.url) {
        youtubeChannelId = existing.youtubeChannelId;
    }
    // Saving fetches the picture again, e.g. after the channel changed it.
    const newImageFile = await storeChannelImage(thumbnailUrl);

    try {
        const channel = await db.transaction(async (transaction) => {
            const [savedChannel] = await transaction
                .update(youtubeChannelsTable)
                // Without a new picture (API not reachable) the old one stays.
                .set({ name, url: input.url, type: input.type, imageFile: newImageFile ?? existing.imageFile, youtubeChannelId })
                .where(eq(youtubeChannelsTable.id, id))
                .returning();
            if (!savedChannel) {
                return null;
            }
            // A new link can mean another channel, and YouTube Music has no videos to subscribe to.
            await deleteUnusedSubscriptions(transaction);
            const memberIds = await saveChannelMembers(transaction, id, input);
            return { ...savedChannel, memberIds };
        });
        if (!channel) {
            await removeImage(newImageFile);
            return context.json({ error: 'YouTube channel not found.' }, 404);
        }
        if (newImageFile) {
            await removeImage(existing.imageFile);
        }
        return context.json(channel);
    } catch (error) {
        await removeImage(newImageFile);
        return youtubeChannelDatabaseError(context, error, existing.artistId, input.url);
    }
});

app.delete('/youtube-channels/:id', idParams(['id'], 'YouTube channel not found.'), async (context) => {
    const { id } = context.req.valid('param');

    const [channel] = await db
        .delete(youtubeChannelsTable)
        .where(eq(youtubeChannelsTable.id, id))
        .returning({ imageFile: youtubeChannelsTable.imageFile });
    if (!channel) {
        return context.json({ error: 'YouTube channel not found.' }, 404);
    }
    await deleteUnusedSubscriptions(db);
    await removeImage(channel.imageFile);
    return context.body(null, 204);
});

// No UI for this on purpose: members are imported from kprofiles profiles together with their artist.
app.post('/:artistId/members', idParams(['artistId'], 'Artist not found.'), jsonBody(memberSchema, 'Please provide a member name, up to 20 aliases and a valid picture link.'), async (context) => {
    const { artistId } = context.req.valid('param');

    const input = context.req.valid('json');
    let imageFile: string | null = null;

    try {
        const [artist] = await db
            .select({ id: artistsTable.id })
            .from(artistsTable)
            .where(eq(artistsTable.id, artistId))
            .limit(1);
        if (!artist) {
            return context.json({ error: 'Artist not found.' }, 404);
        }

        if (input.imageSourceUrl) {
            imageFile = await downloadAndStoreImage('members', input.imageSourceUrl);
        }

        const member = await db.transaction(async (transaction) => {
            const [otherMember] = await transaction
                .select({ id: membersTable.id })
                .from(membersTable)
                .where(eq(membersTable.artistId, artistId))
                .limit(1);
            const [savedMember] = await transaction
                .insert(membersTable)
                .values({ artistId, status: input.status ?? 'active', ...input, imageFile })
                .returning();
            // The first member makes it a full artist. With members it is the user's choice (ADR 0048).
            if (!otherMember) {
                await transaction
                    .update(artistsTable)
                    .set({ isMusicOnly: false })
                    .where(and(eq(artistsTable.id, artistId), eq(artistsTable.isMusicOnly, true)));
            }
            return savedMember;
        });
        return context.json(member, 201);
    } catch (error) {
        await removeImage(imageFile);
        if (error instanceof ImageDownloadError) {
            return context.json({ error: error.message }, 400);
        }
        return memberDatabaseError(context, error);
    }
});

members.patch('/:id', idParams(['id'], 'Member not found.'), jsonBody(memberSchema, 'Please provide a member name, up to 20 aliases and a valid picture link.'), async (context) => {
    const { id } = context.req.valid('param');

    const { imageSourceUrl, ...input } = context.req.valid('json');

    const [existing] = await db
        .select({ imageSourceUrl: membersTable.imageSourceUrl, imageFile: membersTable.imageFile })
        .from(membersTable)
        .where(eq(membersTable.id, id))
        .limit(1);
    if (!existing) {
        return context.json({ error: 'Member not found.' }, 404);
    }

    // undefined keeps the picture. The same link is not downloaded again.
    let image = { imageSourceUrl: existing.imageSourceUrl, imageFile: existing.imageFile };
    if (imageSourceUrl === null) {
        image = { imageSourceUrl: null, imageFile: null };
    }
    let newImageFile: string | null = null;
    if (imageSourceUrl && (imageSourceUrl !== existing.imageSourceUrl || !existing.imageFile)) {
        try {
            newImageFile = await downloadAndStoreImage('members', imageSourceUrl);
        } catch (error) {
            if (error instanceof ImageDownloadError) {
                return context.json({ error: error.message }, 400);
            }
            throw error;
        }
        image = { imageSourceUrl, imageFile: newImageFile };
    }
    // The focus of the old picture means nothing for a new one, so it starts at the default again.
    let focus: { imageFocusX?: number; imageFocusY?: number } = {};
    if (image.imageFile !== existing.imageFile) {
        focus = { imageFocusX: DEFAULT_IMAGE_FOCUS.x, imageFocusY: DEFAULT_IMAGE_FOCUS.y };
    }

    try {
        const [member] = await db
            .update(membersTable)
            .set({ ...focus, ...input, ...image })
            .where(eq(membersTable.id, id))
            .returning();
        if (!member) {
            await removeImage(newImageFile);
            return context.json({ error: 'Member not found.' }, 404);
        }
        if (image.imageFile !== existing.imageFile) {
            await removeImage(existing.imageFile);
        }
        return context.json(member);
    } catch (error) {
        await removeImage(newImageFile);
        return memberDatabaseError(context, error);
    }
});

// No UI for this on purpose: Claude links members of the same person (e.g. Yena in
// IZ*ONE and YENA) by creating an idol and setting `idolId` on each member.
idols.post('/', jsonBody(idolSchema, 'Please provide an idol name (1 to 100 characters).'), async (context) => {
    const { name } = context.req.valid('json');

    const [idol] = await db.insert(idolsTable).values({ name }).returning();
    return context.json(idol, 201);
});

// Releases from YouTube Music, so albums can be imported without copying links.
app.get('/:id/discography', idParams(['id'], 'Artist not found.'), youtubeRateLimit, async (context) => {
    const { id } = context.req.valid('param');

    const [artist] = await db
        .select({ id: artistsTable.id })
        .from(artistsTable)
        .where(eq(artistsTable.id, id))
        .limit(1);
    if (!artist) {
        return context.json({ error: 'Artist not found.' }, 404);
    }

    const channels = await db
        .select()
        .from(youtubeChannelsTable)
        .where(eq(youtubeChannelsTable.artistId, id))
        .orderBy(asc(youtubeChannelsTable.id));

    if (channels.length === 0) {
        return context.json({ error: 'Add a YouTube channel to this artist to load its releases.' }, 404);
    }

    channels.sort((a, b) => discographyOrder(a.type) - discographyOrder(b.type));

    // An artist can have several channels (e.g. a variety channel); use the
    // first one that YouTube Music knows as an artist.
    let releases: YouTubeMusicRelease[] = [];
    let failed = false;
    let foundChannelId = false;
    for (const channel of channels) {
        try {
            const channelId = await fetchYouTubeDataApiChannelId(channel.url);
            if (!channelId) {
                continue;
            }
            foundChannelId = true;
            releases = await fetchDiscography(channelId);
            if (releases.length > 0) {
                break;
            }
        } catch (error) {
            console.error(`Could not load releases for ${channel.url}:`, error);
            failed = true;
        }
    }

    if (releases.length === 0 && failed) {
        return context.json({ error: 'Could not load releases from YouTube Music.' }, 502);
    }
    // Handle URLs (@name) can only be resolved with a YouTube Data API key.
    if (!foundChannelId) {
        return context.json({ error: 'Could not find the YouTube channel ID of this artist.' }, 502);
    }

    const browseIds = releases.map((release) => release.browseId);
    const importedAlbums = browseIds.length > 0
        ? await db
            .select({ browseId: albumsTable.youtubeBrowseId })
            .from(albumsTable)
            .where(inArray(albumsTable.youtubeBrowseId, browseIds))
        : [];
    const importedBrowseIds = new Set(importedAlbums.map((album) => album.browseId));

    return context.json({
        releases: releases.map((release) => ({
            ...release,
            imported: importedBrowseIds.has(release.browseId),
        })),
    });
});

export default app;
