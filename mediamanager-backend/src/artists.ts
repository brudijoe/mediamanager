import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { DrizzleQueryError, and, asc, eq, inArray } from 'drizzle-orm';
import { db } from './db/index.js';
import {
    albumsTable,
    artistsTable,
    idolsTable,
    membersTable,
    youtubeChannelMembersTable,
    youtubeChannelsTable,
} from './db/schema.js';
import { fetchYouTubeDataApiChannelId, fetchYouTubeDataApiChannelInfo } from './lib/youtube-data-api.js';
import { fetchDiscography, type YouTubeMusicRelease } from './lib/youtube-music.js';
import { MAX_URL_LENGTH, databaseId, dateOnly, idParams, jsonBody } from './lib/validation.js';
import { youtubeRateLimit } from './lib/rate-limit.js';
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
    artistStatus: string;
    memberName: string;
    memberStatus: string;
};

type YouTubeChannelInput = {
    url: string;
    type: 'official' | 'fan' | 'member';
    memberIds?: number[];
};

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const artistSchema = z.object({
    name: z.string().trim().min(1).max(100),
    type: z.enum(['group', 'band', 'solo']).optional(),
    gender: z.enum(['female', 'male', 'mixed']).optional(),
    status: z.enum(['active', 'disbanded']).optional(),
    // undefined = keep the current date, e.g. when the edit dialog does not send it.
    debutDate: dateOnly.nullable().optional(),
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
            artistStatus: artist.status,
            memberName: other.name,
            memberStatus: other.status,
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

// Turns the ways users paste a channel ("youtube.com/@name", ".../channel/UC…/videos")
// into one form. Anything that is not a channel page returns null.
function normalizeYouTubeChannelUrl(rawUrl: string): string | null {
    try {
        const url = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
        if (
            !['http:', 'https:'].includes(url.protocol) ||
            !['youtube.com', 'www.youtube.com'].includes(url.hostname.toLocaleLowerCase()) ||
            url.username ||
            url.password ||
            url.port
        ) {
            return null;
        }

        const path = url.pathname.replace(/\/+$/, '').replace(/\/videos$/i, '');
        const decodedPath = decodeURIComponent(path);
        if (!/^\/(?:@[\p{L}\p{M}\p{N}._-]+|(?:channel|c|user)\/[\p{L}\p{M}\p{N}._-]+)$/iu.test(decodedPath)) {
            return null;
        }

        return `https://www.youtube.com${path}/videos`;
    } catch {
        return null;
    }
}

const youtubeChannelSchema = z.object({
    // pipe(z.string()) rejects the null that normalizeYouTubeChannelUrl returns for non-channel URLs.
    url: z.string().trim().max(MAX_URL_LENGTH).transform(normalizeYouTubeChannelUrl).pipe(z.string()),
    type: z.enum(['official', 'fan', 'member']),
    // Who runs a member channel. undefined = keep the current members.
    memberIds: z.array(databaseId).max(100).optional(),
});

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

    // Also when the type changed: an official or fan channel is not run by a member.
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

// Name and thumbnail come from the Data API. Without it, the name falls back to
// the URL identifier and the channel simply has no thumbnail.
async function resolveYouTubeChannelDetails(input: YouTubeChannelInput): Promise<{ name: string; thumbnailUrl: string | null }> {
    try {
        const info = await fetchYouTubeDataApiChannelInfo(input.url);
        if (info) {
            return {
                name: info.name ?? getYouTubeChannelUrlName(input.url),
                thumbnailUrl: info.thumbnailUrl,
            };
        }
    } catch (error) {
        console.error('Could not retrieve YouTube channel details through the Data API; using the URL identifier:', error);
    }

    return { name: getYouTubeChannelUrlName(input.url), thumbnailUrl: null };
}

// The channel works without a picture, so a failed download is only logged.
async function storeChannelImage(thumbnailUrl: string | null): Promise<string | null> {
    if (!thumbnailUrl) {
        return null;
    }
    try {
        return await downloadAndStoreImage('channels', thumbnailUrl);
    } catch (error) {
        console.error('Could not store the YouTube channel picture:', error);
        return null;
    }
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

app.get('/', async (context) => {
    const [artists, members, youtubeChannels, channelMembers] = await Promise.all([
        db.select().from(artistsTable).orderBy(asc(artistsTable.name)),
        db.select().from(membersTable).orderBy(asc(membersTable.name)),
        db.select().from(youtubeChannelsTable).orderBy(asc(youtubeChannelsTable.name)),
        db.select().from(youtubeChannelMembersTable).orderBy(asc(youtubeChannelMembersTable.memberId)),
    ]);
    return context.json({
        artists: artists.map((artist) => ({
            ...artist,
            members: members
                .filter((member) => member.artistId === artist.id)
                .map((member) => ({
                    ...member,
                    otherGroups: findOtherGroups(member, members, artists),
                })),
            youtubeChannels: youtubeChannels
                .filter((channel) => channel.artistId === artist.id)
                .map((channel) => ({
                    ...channel,
                    memberIds: channelMembers
                        .filter((channelMember) => channelMember.channelId === channel.id)
                        .map((channelMember) => channelMember.memberId),
                })),
        })),
    });
});

// No UI for this on purpose: Claude imports new artists from kprofiles profiles through this route.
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

        const { name, thumbnailUrl } = await resolveYouTubeChannelDetails(input);
        imageFile = await storeChannelImage(thumbnailUrl);

        const channel = await db.transaction(async (transaction) => {
            const [savedChannel] = await transaction
                .insert(youtubeChannelsTable)
                .values({ artistId, name, url: input.url, type: input.type, imageFile })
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
        .select({ imageFile: youtubeChannelsTable.imageFile, artistId: youtubeChannelsTable.artistId })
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

    const { name, thumbnailUrl } = await resolveYouTubeChannelDetails(input);
    // Saving fetches the picture again, e.g. after the channel changed it.
    const newImageFile = await storeChannelImage(thumbnailUrl);

    try {
        const channel = await db.transaction(async (transaction) => {
            const [savedChannel] = await transaction
                .update(youtubeChannelsTable)
                // Without a new picture (API not reachable) the old one stays.
                .set({ name, url: input.url, type: input.type, imageFile: newImageFile ?? existing.imageFile })
                .where(eq(youtubeChannelsTable.id, id))
                .returning();
            if (!savedChannel) {
                return null;
            }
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

        const [member] = await db
            .insert(membersTable)
            .values({ artistId, status: input.status ?? 'active', ...input, imageFile })
            .returning();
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

    // Fan and member channels are no YouTube Music artist, so the official ones go first.
    channels.sort((a, b) => Number(a.type !== 'official') - Number(b.type !== 'official'));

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
