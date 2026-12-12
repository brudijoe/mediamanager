import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { asc, eq, inArray } from 'drizzle-orm';
import { db } from './db/index.js';
import {
    albumsTable,
    artistsTable,
    idolsTable,
    membersTable,
    youtubeChannelsTable,
} from './db/schema.js';
import { fetchYouTubeDataApiChannelId, fetchYouTubeDataApiChannelName } from './lib/youtube-data-api.js';
import { fetchDiscography, type YouTubeMusicRelease } from './lib/youtube-music.js';
import { databaseId, dateOnly, jsonBody } from './lib/validation.js';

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
};

const artistSchema = z.object({
    name: z.string().trim().min(1).max(100),
    // An empty genre means "no genre".
    genre: z.string().trim().max(100).nullish().transform((genre) => genre || null),
    gender: z.enum(['female', 'male', 'mixed']).optional(),
    status: z.enum(['active', 'disbanded']).optional(),
    // undefined = keep the current date, e.g. when the edit dialog does not send it.
    debutDate: dateOnly.nullable().optional(),
});

function isUniqueViolation(error: unknown): boolean {
    return Boolean(
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === '23505',
    );
}

// Empty and duplicate aliases add nothing to the search, and neither does the name itself.
function cleanAliases(aliases: string[], name: string): string[] {
    const usefulAliases = aliases.filter((alias) => alias && alias.toLocaleLowerCase() !== name.toLocaleLowerCase());
    return [...new Set(usefulAliases)];
}

const memberSchema = z.object({
    name: z.string().trim().min(1).max(100),
    status: z.enum(['active', 'former']).optional(),
    aliases: z.array(z.string().trim().max(100)).max(20).default([]),
    // undefined = keep the current link, null = unlink from the idol.
    idolId: databaseId.nullable().optional(),
}).transform((member) => ({ ...member, aliases: cleanAliases(member.aliases, member.name) }));

const idolSchema = z.object({
    name: z.string().trim().min(1).max(100),
});

function isForeignKeyViolation(error: unknown): boolean {
    return Boolean(
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === '23503',
    );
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
    return databaseError(context, error);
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
    url: z.string().trim().max(2048).transform(normalizeYouTubeChannelUrl).pipe(z.string()),
});

function getYouTubeChannelUrlName(url: string): string {
    const path = new URL(url).pathname.replace(/\/+$/, '').replace(/\/videos$/i, '');
    const segments = decodeURIComponent(path).split('/').filter(Boolean);
    return segments.at(-1)!;
}

async function resolveYouTubeChannelName(input: YouTubeChannelInput): Promise<string> {
    try {
        const name = await fetchYouTubeDataApiChannelName(input.url);
        if (name) {
            return name;
        }
    } catch (error) {
        console.error('Could not retrieve YouTube channel name through the Data API; using the URL identifier:', error);
    }

    return getYouTubeChannelUrlName(input.url);
}

function databaseError(context: Context, error: unknown) {
    if (isUniqueViolation(error)) {
        return context.json({ error: 'An artist with this name already exists.' }, 409);
    }

    return context.json({ error: 'The database is unavailable.' }, 503);
}

function youtubeChannelDatabaseError(context: Context, error: unknown) {
    if (isUniqueViolation(error)) {
        return context.json({ error: 'This YouTube channel has already been added to this artist.' }, 409);
    }

    return context.json({ error: 'The database is unavailable.' }, 503);
}

app.get('/', async (context) => {
    try {
        const [artists, members, youtubeChannels] = await Promise.all([
            db.select().from(artistsTable).orderBy(asc(artistsTable.name)),
            db.select().from(membersTable).orderBy(asc(membersTable.name)),
            db.select().from(youtubeChannelsTable).orderBy(asc(youtubeChannelsTable.name)),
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
                youtubeChannels: youtubeChannels.filter((channel) => channel.artistId === artist.id),
            })),
        });
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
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

app.patch('/:id', jsonBody(artistSchema, 'Please provide an artist name (1 to 100 characters).'), async (context) => {
    const id = Number(context.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
        return context.json({ error: 'Please provide a valid artist id.' }, 400);
    }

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

app.post('/:artistId/youtube-channels', jsonBody(youtubeChannelSchema, 'Please provide a valid YouTube channel URL.'), async (context) => {
    const artistId = Number(context.req.param('artistId'));
    if (!Number.isSafeInteger(artistId) || artistId < 1) {
        return context.json({ error: 'Please provide a valid artist id.' }, 400);
    }

    const input = context.req.valid('json');

    try {
        const [artist] = await db
            .select({ id: artistsTable.id })
            .from(artistsTable)
            .where(eq(artistsTable.id, artistId))
            .limit(1);
        if (!artist) {
            return context.json({ error: 'Artist not found.' }, 404);
        }

        const name = await resolveYouTubeChannelName(input);

        const [channel] = await db
            .insert(youtubeChannelsTable)
            .values({ artistId, name, url: input.url })
            .returning();
        return context.json(channel, 201);
    } catch (error) {
        return youtubeChannelDatabaseError(context, error);
    }
});

app.patch('/youtube-channels/:id', jsonBody(youtubeChannelSchema, 'Please provide a valid YouTube channel URL.'), async (context) => {
    const id = Number(context.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
        return context.json({ error: 'Please provide a valid YouTube channel id.' }, 400);
    }

    const input = context.req.valid('json');

    const name = await resolveYouTubeChannelName(input);

    try {
        const [channel] = await db
            .update(youtubeChannelsTable)
            .set({ name, url: input.url })
            .where(eq(youtubeChannelsTable.id, id))
            .returning();
        if (!channel) {
            return context.json({ error: 'YouTube channel not found.' }, 404);
        }
        return context.json(channel);
    } catch (error) {
        return youtubeChannelDatabaseError(context, error);
    }
});

app.delete('/youtube-channels/:id', async (context) => {
    const id = Number(context.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
        return context.json({ error: 'Please provide a valid YouTube channel id.' }, 400);
    }

    try {
        const [channel] = await db
            .delete(youtubeChannelsTable)
            .where(eq(youtubeChannelsTable.id, id))
            .returning({ id: youtubeChannelsTable.id });
        if (!channel) {
            return context.json({ error: 'YouTube channel not found.' }, 404);
        }
        return context.body(null, 204);
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

// No UI for this on purpose: members are imported from kprofiles profiles together with their artist.
app.post('/:artistId/members', jsonBody(memberSchema, 'Please provide a member name and up to 20 aliases.'), async (context) => {
    const artistId = Number(context.req.param('artistId'));
    if (!Number.isSafeInteger(artistId) || artistId < 1) {
        return context.json({ error: 'Please provide a valid artist id.' }, 400);
    }

    const input = context.req.valid('json');

    try {
        const [artist] = await db
            .select({ id: artistsTable.id })
            .from(artistsTable)
            .where(eq(artistsTable.id, artistId))
            .limit(1);
        if (!artist) {
            return context.json({ error: 'Artist not found.' }, 404);
        }

        const [member] = await db
            .insert(membersTable)
            .values({ artistId, status: input.status ?? 'active', ...input })
            .returning();
        return context.json(member, 201);
    } catch (error) {
        return memberDatabaseError(context, error);
    }
});

members.patch('/:id', jsonBody(memberSchema, 'Please provide a member name and up to 20 aliases.'), async (context) => {
    const id = Number(context.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
        return context.json({ error: 'Please provide a valid member id.' }, 400);
    }

    const input = context.req.valid('json');

    try {
        const [member] = await db
            .update(membersTable)
            .set(input)
            .where(eq(membersTable.id, id))
            .returning();
        if (!member) {
            return context.json({ error: 'Member not found.' }, 404);
        }
        return context.json(member);
    } catch (error) {
        return memberDatabaseError(context, error);
    }
});

// No UI for this on purpose: Claude links members of the same person (e.g. Yena in
// IZ*ONE and YENA) by creating an idol and setting `idolId` on each member.
idols.post('/', jsonBody(idolSchema, 'Please provide an idol name (1 to 100 characters).'), async (context) => {
    const { name } = context.req.valid('json');

    try {
        const [idol] = await db.insert(idolsTable).values({ name }).returning();
        return context.json(idol, 201);
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

// Releases from YouTube Music, so albums can be imported without copying links.
app.get('/:id/discography', async (context) => {
    const id = Number(context.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
        return context.json({ error: 'Please provide a valid artist id.' }, 400);
    }

    let channels: Array<typeof youtubeChannelsTable.$inferSelect>;
    try {
        const [artist] = await db
            .select({ id: artistsTable.id })
            .from(artistsTable)
            .where(eq(artistsTable.id, id))
            .limit(1);
        if (!artist) {
            return context.json({ error: 'Artist not found.' }, 404);
        }

        channels = await db
            .select()
            .from(youtubeChannelsTable)
            .where(eq(youtubeChannelsTable.artistId, id))
            .orderBy(asc(youtubeChannelsTable.id));
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }

    if (channels.length === 0) {
        return context.json({ error: 'Add a YouTube channel to this artist to load its releases.' }, 404);
    }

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

    try {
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
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

export default app;
