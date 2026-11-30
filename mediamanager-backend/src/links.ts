import { Hono } from 'hono';
import { asc, eq, inArray } from 'drizzle-orm';
import { db } from './db/index.js';
import { artistsTable, linkMembersTable, linksTable, membersTable } from './db/schema.js';
import { getYouTubeThumbnailUrl, getYouTubeVideoId } from './lib/youtube.js';
import { fetchYouTubeVideoInfo } from './lib/youtube-video-info.js';

const app = new Hono();

function addThumbnail<T extends { url: string }>(link: T) {
    return {
        ...link,
        thumbnailUrl: getYouTubeThumbnailUrl(link.url),
    };
}

// Return all links saved in PostgreSQL.
app.get('/', async (context) => {
    try {
        const [links, artists, members, linkMembers] = await Promise.all([
            db
                .select()
                .from(linksTable)
                .orderBy(asc(linksTable.id))
                .limit(100),
            db.select().from(artistsTable),
            db.select().from(membersTable),
            db.select().from(linkMembersTable),
        ]);
        const artistsById = new Map(artists.map((artist) => [artist.id, artist]));
        const membersById = new Map(members.map((member) => [member.id, member]));

        return context.json({
            links: links.map((link) => {
                const artist = link.artistId ? artistsById.get(link.artistId) : undefined;
                const linkedMembers = linkMembers
                    .filter((linkMember) => linkMember.linkId === link.id)
                    .map((linkMember) => membersById.get(linkMember.memberId))
                    .filter((member) => member !== undefined)
                    .map((member) => ({
                        id: member.id,
                        name: member.name,
                        status: member.status,
                        aliases: member.aliases,
                        artistName: artistsById.get(member.artistId)?.name ?? null,
                    }));
                return addThumbnail({
                    ...link,
                    artistName: artist?.name ?? null,
                    artistGenre: artist?.genre ?? null,
                    members: linkedMembers,
                });
            }),
        });
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

// Add a YouTube video URL to PostgreSQL.
app.post('/', async (context) => {
    let body: unknown;
    try {
        body = await context.req.json();
    } catch {
        return context.json({ error: 'Please provide a valid YouTube video URL.' }, 400);
    }

    if (
        !body ||
        typeof body !== 'object' ||
        !('url' in body) ||
        typeof body.url !== 'string'
    ) {
        return context.json({ error: 'Please provide a valid YouTube video URL.' }, 400);
    }

    const url = body.url.trim();
    if (!getYouTubeVideoId(url)) {
        return context.json({ error: 'Please provide a valid YouTube video URL.' }, 400);
    }

    if (
        !('artistId' in body) ||
        typeof body.artistId !== 'number' ||
        !Number.isSafeInteger(body.artistId) ||
        body.artistId < 1 ||
        ('isCollaboration' in body && typeof body.isCollaboration !== 'boolean')
    ) {
        return context.json({ error: 'Please select an artist.' }, 400);
    }

    const rawMemberIds = 'memberIds' in body ? body.memberIds : [];
    if (
        !Array.isArray(rawMemberIds) ||
        rawMemberIds.some((id) => typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1)
    ) {
        return context.json({ error: 'Please provide valid member selections.' }, 400);
    }
    const memberIds = [...new Set(rawMemberIds)];

    const isCollaboration = 'isCollaboration' in body && body.isCollaboration === true;

    try {
        const [artist] = await db
            .select()
            .from(artistsTable)
            .where(eq(artistsTable.id, body.artistId))
            .limit(1);
        if (!artist) {
            return context.json({ error: 'The selected artist does not exist.' }, 404);
        }

        const selectedMembers = memberIds.length > 0
            ? await db
                .select()
                .from(membersTable)
                .where(inArray(membersTable.id, memberIds))
            : [];
        if (selectedMembers.length !== memberIds.length) {
            return context.json({ error: 'One or more selected members do not exist.' }, 404);
        }

        let metadata = { title: null as string | null, channelName: null as string | null };
        try {
            metadata = await fetchYouTubeVideoInfo(url);
        } catch (error) {
            console.error('Could not fetch YouTube video metadata:', error);
        }

        const values = {
            url,
            artistId: artist.id,
            isCollaboration,
            ...metadata,
        };
        const link = memberIds.length === 0
            ? (await db
                .insert(linksTable)
                .values(values)
                .onConflictDoNothing({ target: linksTable.url })
                .returning())[0] ?? null
            : await db.transaction(async (transaction) => {
                const [savedLink] = await transaction
                    .insert(linksTable)
                    .values(values)
                    .onConflictDoNothing({ target: linksTable.url })
                    .returning();
                if (!savedLink) {
                    return null;
                }

                await transaction
                    .insert(linkMembersTable)
                    .values(memberIds.map((memberId) => ({ linkId: savedLink.id, memberId })));
                return savedLink;
            });

        if (!link) {
            return context.json({ error: 'This link has already been added.' }, 409);
        }

        return context.json(addThumbnail({
            ...link,
            artistName: artist.name,
            artistGenre: artist.genre,
            members: selectedMembers.map((member) => ({
                id: member.id,
                name: member.name,
                status: member.status,
                aliases: member.aliases,
                artistName: artist.id === member.artistId
                    ? artist.name
                    : null,
            })),
        }), 201);
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

// Remove one link by its database ID.
app.delete('/:id', async (context) => {
    const id = Number(context.req.param('id'));

    try {
        await db
            .delete(linksTable)
            .where(eq(linksTable.id, id));

        return context.body(null, 204);
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});


export default app;