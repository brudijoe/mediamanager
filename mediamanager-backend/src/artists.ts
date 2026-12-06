import { Hono, type Context } from 'hono';
import { asc, eq, inArray } from 'drizzle-orm';
import { db } from './db/index.js';
import {
    albumsTable,
    artistsTable,
    linkMembersTable,
    linksTable,
    membersTable,
    youtubeChannelsTable,
} from './db/schema.js';
import { fetchYouTubeDataApiChannelId, fetchYouTubeDataApiChannelName } from './lib/youtube-data-api.js';
import { fetchDiscography, type YouTubeMusicRelease } from './lib/youtube-music.js';

const app = new Hono();
// Mounted at /members (see app.ts) to match openapi.yaml and the frontend.
// Inside the artists router these routes ended up at /artists/members/:id.
export const members = new Hono();

type ArtistInput = {
    name: string;
    genre: string | null;
    gender?: 'female' | 'male' | 'mixed';
    status?: 'active' | 'disbanded';
};

type MemberInput = {
    name: string;
    status?: 'active' | 'former';
    aliases: string[];
};

type YouTubeChannelInput = {
    url: string;
};

function getArtistInput(body: unknown): ArtistInput | null {
    if (!body || typeof body !== 'object' || !('name' in body) || typeof body.name !== 'string') {
        return null;
    }

    const name = body.name.trim();
    const genre = 'genre' in body && typeof body.genre === 'string'
        ? body.genre.trim() || null
        : null;

    let gender: 'female' | 'male' | 'mixed' | undefined = undefined;
    if ('gender' in body) {
        if (body.gender === 'female' || body.gender === 'male' || body.gender === 'mixed') {
            gender = body.gender;
        } else {
            return null;
        }
    }

    let status: 'active' | 'disbanded' | undefined = undefined;
    if ('status' in body) {
        if (body.status === 'active' || body.status === 'disbanded') {
            status = body.status;
        } else {
            return null;
        }
    }

    if (name.length === 0 || name.length > 100 || (genre?.length ?? 0) > 100) {
        return null;
    }

    return { 
        name, 
        genre,
        ...(gender ? { gender } : {}),
        ...(status ? { status } : {}),
    };
}

function isUniqueViolation(error: unknown): boolean {
    return Boolean(
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === '23505',
    );
}

function getMemberInput(body: unknown): MemberInput | null {
    if (!body || typeof body !== 'object' || !('name' in body) || typeof body.name !== 'string') {
        return null;
    }

    const name = body.name.trim();
    if ('status' in body && body.status !== 'active' && body.status !== 'former') {
        return null;
    }
    const status = 'status' in body ? body.status : undefined;
    if ('aliases' in body && body.aliases !== undefined && (
        !Array.isArray(body.aliases) ||
        body.aliases.some((alias) => typeof alias !== 'string')
    )) {
        return null;
    }

    const aliases = 'aliases' in body && Array.isArray(body.aliases)
        ? body.aliases.map((alias) => alias.trim()).filter(Boolean)
        : [];

    if (
        name.length === 0 ||
        name.length > 100 ||
        aliases.length > 20 ||
        aliases.some((alias) => alias.length > 100)
    ) {
        return null;
    }

    return {
        name,
        ...(status === 'active' || status === 'former' ? { status } : {}),
        aliases: [...new Set(aliases.filter((alias) => alias.toLocaleLowerCase() !== name.toLocaleLowerCase()))],
    };
}

function getYouTubeChannelInput(body: unknown): YouTubeChannelInput | null {
    if (
        !body ||
        typeof body !== 'object' ||
        !('url' in body) ||
        typeof body.url !== 'string'
    ) {
        return null;
    }

    const rawUrl = body.url.trim();
    if (rawUrl.length > 2048) {
        return null;
    }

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

        return { url: `https://www.youtube.com${path}/videos` };
    } catch {
        return null;
    }
}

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
                members: members.filter((member) => member.artistId === artist.id),
                youtubeChannels: youtubeChannels.filter((channel) => channel.artistId === artist.id),
            })),
        });
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

app.post('/', async (context) => {
    let body: unknown;
    try {
        body = await context.req.json();
    } catch {
        body = null;
    }

    const input = getArtistInput(body);
    if (!input) {
        return context.json({ error: 'Please provide an artist name (1 to 100 characters).' }, 400);
    }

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

app.patch('/:id', async (context) => {
    const id = Number(context.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
        return context.json({ error: 'Please provide a valid artist id.' }, 400);
    }

    let body: unknown;
    try {
        body = await context.req.json();
    } catch {
        body = null;
    }

    const input = getArtistInput(body);
    if (!input) {
        return context.json({ error: 'Please provide an artist name (1 to 100 characters).' }, 400);
    }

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

app.post('/:artistId/youtube-channels', async (context) => {
    const artistId = Number(context.req.param('artistId'));
    if (!Number.isSafeInteger(artistId) || artistId < 1) {
        return context.json({ error: 'Please provide a valid artist id.' }, 400);
    }

    let body: unknown;
    try {
        body = await context.req.json();
    } catch {
        body = null;
    }

    const input = getYouTubeChannelInput(body);
    if (!input) {
        return context.json({ error: 'Please provide a valid YouTube channel URL.' }, 400);
    }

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

app.patch('/youtube-channels/:id', async (context) => {
    const id = Number(context.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
        return context.json({ error: 'Please provide a valid YouTube channel id.' }, 400);
    }

    let body: unknown;
    try {
        body = await context.req.json();
    } catch {
        body = null;
    }

    const input = getYouTubeChannelInput(body);
    if (!input) {
        return context.json({ error: 'Please provide a valid YouTube channel URL.' }, 400);
    }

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

app.post('/:artistId/members', async (context) => {
    const artistId = Number(context.req.param('artistId'));
    if (!Number.isSafeInteger(artistId) || artistId < 1) {
        return context.json({ error: 'Please provide a valid artist id.' }, 400);
    }

    let body: unknown;
    try {
        body = await context.req.json();
    } catch {
        body = null;
    }

    const input = getMemberInput(body);
    if (!input) {
        return context.json({ error: 'Please provide a member name and up to 20 aliases.' }, 400);
    }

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
        return databaseError(context, error);
    }
});

members.patch('/:id', async (context) => {
    const id = Number(context.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
        return context.json({ error: 'Please provide a valid member id.' }, 400);
    }

    let body: unknown;
    try {
        body = await context.req.json();
    } catch {
        body = null;
    }

    const input = getMemberInput(body);
    if (!input) {
        return context.json({ error: 'Please provide a member name and up to 20 aliases.' }, 400);
    }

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
        return databaseError(context, error);
    }
});

members.delete('/:id', async (context) => {
    const id = Number(context.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
        return context.json({ error: 'Please provide a valid member id.' }, 400);
    }

    try {
        const [link] = await db
            .select({ id: linkMembersTable.linkId })
            .from(linkMembersTable)
            .where(eq(linkMembersTable.memberId, id))
            .limit(1);
        if (link) {
            return context.json({ error: 'This member is assigned to saved videos and cannot be deleted.' }, 409);
        }

        const [member] = await db
            .delete(membersTable)
            .where(eq(membersTable.id, id))
            .returning({ id: membersTable.id });
        if (!member) {
            return context.json({ error: 'Member not found.' }, 404);
        }

        return context.body(null, 204);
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

app.delete('/:id', async (context) => {
    const id = Number(context.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
        return context.json({ error: 'Please provide a valid artist id.' }, 400);
    }

    try {
        const [link] = await db
            .select({ id: linksTable.id })
            .from(linksTable)
            .where(eq(linksTable.artistId, id))
            .limit(1);
        if (link) {
            return context.json({ error: 'This artist is assigned to saved links and cannot be deleted.' }, 409);
        }

        const [album] = await db
            .select({ id: albumsTable.id })
            .from(albumsTable)
            .where(eq(albumsTable.artistId, id))
            .limit(1);
        if (album) {
            return context.json({ error: 'This artist is assigned to saved albums and cannot be deleted.' }, 409);
        }

        const [member] = await db
            .select({ id: membersTable.id })
            .from(membersTable)
            .where(eq(membersTable.artistId, id))
            .limit(1);
        if (member) {
            return context.json({ error: "Remove this artist's members before deleting the artist." }, 409);
        }

        const [artist] = await db
            .delete(artistsTable)
            .where(eq(artistsTable.id, id))
            .returning({ id: artistsTable.id });
        if (!artist) {
            return context.json({ error: 'Artist not found.' }, 404);
        }

        return context.body(null, 204);
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

export default app;
