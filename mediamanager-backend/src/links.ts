import { Hono } from 'hono';
import { and, asc, count, eq, inArray, isNull, lte, or } from 'drizzle-orm';
import { db } from './db/index.js';
import {
    artistsTable,
    linkMembersTable,
    linksTable,
    membersTable,
    videoHighlightMembersTable,
    videoHighlightsTable,
} from './db/schema.js';
import {
    getYouTubeThumbnailUrl,
    getYouTubeTimestampSeconds,
    getYouTubeVideoId,
    isDateOnly,
} from './lib/youtube.js';
import { fetchYouTubeDataApiVideoInfo } from './lib/youtube-data-api.js';
import { fetchYouTubeVideoInfo } from './lib/youtube-video-info.js';
import { hasEnglishSubtitlesInTitle } from './lib/title-subtitles.js';
import { findMissingKeywords } from './keywords.js';

const app = new Hono();
const REFRESH_COOLDOWN_MS = 5 * 60 * 1000;
const MAX_HIGHLIGHTS_PER_LINK = 100;

// Keywords are checked against the keywords table in the handlers; here only the shape.
function isKeywordList(value: unknown): value is string[] {
    return Array.isArray(value) && value.every((keyword) => typeof keyword === 'string');
}

function unknownKeywordsError(names: string[]) {
    return { error: `Unknown keywords: ${names.join(', ')}.` };
}

function addThumbnail<T extends {
    url: string;
    refreshAvailableAt?: Date | null;
    subtitleNotifiedAt?: Date | null;
}>(link: T) {
    const { refreshAvailableAt, subtitleNotifiedAt: _subtitleNotifiedAt, ...linkData } = link;
    return {
        ...linkData,
        thumbnailUrl: getYouTubeThumbnailUrl(link.url),
        refreshRemainingMs: Math.max(0, (refreshAvailableAt?.getTime() ?? 0) - Date.now()),
    };
}

type LinkMetadata = {
    title: string | null;
    channelName: string | null;
    channelId: string | null;
    publishedAt: string | null;
    durationSeconds: number | null;
    englishSubtitles: boolean | null;
    subtitleCheckedAt: Date | null;
    subtitleCheckFailed: boolean;
    playableInEmbed: boolean | null;
};

type LinkDetailsInput = {
    description: string | null;
    publishedAt: string | null;
    rating: number | null;
    status: 'to-watch' | 'watching' | 'watched';
    artistId: number | null;
    isCollaboration: boolean;
    memberIds: number[];
    keywords: string[];
    positionSeconds?: number | null;
};

type HighlightInput = {
    description: string;
    positionSeconds: number;
    memberIds: number[];
    keywords: string[];
};

function isHighlightInput(value: unknown): value is HighlightInput {
    if (!value || typeof value !== 'object') {
        return false;
    }

    const highlight = value as Record<string, unknown>;
    return typeof highlight.description === 'string'
        && highlight.description.trim().length > 0
        && highlight.description.length <= 5000
        && typeof highlight.positionSeconds === 'number'
        && Number.isSafeInteger(highlight.positionSeconds)
        && highlight.positionSeconds >= 0
        && highlight.positionSeconds <= 2_147_483_647
        && Array.isArray(highlight.memberIds)
        && highlight.memberIds.every((id) => typeof id === 'number' && Number.isSafeInteger(id) && id > 0)
        && isKeywordList(highlight.keywords);
}

function isLinkDetailsInput(value: unknown): value is LinkDetailsInput {
    if (!value || typeof value !== 'object') {
        return false;
    }

    const details = value as Record<string, unknown>;
    return (details.description === null
            || (typeof details.description === 'string' && details.description.length <= 5000))
        && (details.publishedAt === null || isDateOnly(details.publishedAt))
        && (details.rating === null
            || (typeof details.rating === 'number'
                && Number.isInteger(details.rating)
                && details.rating >= 1
                && details.rating <= 10))
        && (details.status === 'to-watch'
            || details.status === 'watching'
            || details.status === 'watched')
        && (details.artistId === null
            || (typeof details.artistId === 'number'
                && Number.isSafeInteger(details.artistId)
                && details.artistId > 0))
        && typeof details.isCollaboration === 'boolean'
        && Array.isArray(details.memberIds)
        && details.memberIds.every((id) => typeof id === 'number' && Number.isSafeInteger(id) && id > 0)
        && isKeywordList(details.keywords)
        && (details.positionSeconds === undefined
            || details.positionSeconds === null
            || (typeof details.positionSeconds === 'number'
                && Number.isSafeInteger(details.positionSeconds)
                && details.positionSeconds >= 0
                && details.positionSeconds <= 2_147_483_647));
}

async function fetchLinkMetadata(
    url: string,
    previous?: Partial<LinkMetadata>,
): Promise<LinkMetadata> {
    const [youtubeApiInfo, youtubeScrapedInfo] = await Promise.all([
        fetchYouTubeDataApiVideoInfo(url).catch((error) => {
            console.error('Could not fetch video metadata through YouTube Data API:', error);
            return null;
        }),
        fetchYouTubeVideoInfo(url).catch((error) => {
            console.error('Could not fetch video and subtitle metadata from YouTube:', error);
            return null;
        }),
    ]);

    if (!youtubeApiInfo && !youtubeScrapedInfo && !previous) {
        throw new Error('Video metadata is unavailable from YouTube.');
    }

    let subtitles = {
        englishSubtitles: youtubeScrapedInfo?.englishSubtitles ?? previous?.englishSubtitles ?? null,
        subtitleCheckedAt: youtubeScrapedInfo ? new Date() : previous?.subtitleCheckedAt ?? null,
        subtitleCheckFailed: !youtubeScrapedInfo,
    };

    const title = youtubeApiInfo?.title
        ?? youtubeScrapedInfo?.title
        ?? previous?.title
        ?? null;

    // A title like "[ENG SUB]" already tells us the answer, even when the
    // caption check on the watch page fails.
    if (hasEnglishSubtitlesInTitle(title)) {
        subtitles = {
            englishSubtitles: true,
            subtitleCheckedAt: new Date(),
            subtitleCheckFailed: false,
        };
    }

    return {
        title,
        channelName: youtubeApiInfo?.channelName
            ?? youtubeScrapedInfo?.channelName
            ?? previous?.channelName
            ?? null,
        channelId: youtubeApiInfo?.channelId
            ?? youtubeScrapedInfo?.channelId
            ?? previous?.channelId
            ?? null,
        publishedAt: youtubeApiInfo?.publishedAt
            ?? youtubeScrapedInfo?.publishedAt
            ?? previous?.publishedAt
            ?? null,
        durationSeconds: youtubeApiInfo?.durationSeconds
            ?? youtubeScrapedInfo?.durationSeconds
            ?? previous?.durationSeconds
            ?? null,
        ...subtitles,
        playableInEmbed: youtubeScrapedInfo?.playableInEmbed ?? previous?.playableInEmbed ?? null,
    };
}

// Return all links saved in PostgreSQL.
app.get('/', async (context) => {
    try {
        const [links, artists, members, linkMembers, highlights, highlightMembers] = await Promise.all([
            db
                .select()
                .from(linksTable)
                .orderBy(asc(linksTable.id)),
            db.select().from(artistsTable),
            db.select().from(membersTable),
            db.select().from(linkMembersTable),
            db.select().from(videoHighlightsTable),
            db.select().from(videoHighlightMembersTable),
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
                const linkHighlights = highlights
                    .filter((highlight) => highlight.linkId === link.id)
                    .map((highlight) => ({
                        ...highlight,
                        members: highlightMembers
                            .filter((highlightMember) => highlightMember.highlightId === highlight.id)
                            .map((highlightMember) => membersById.get(highlightMember.memberId))
                            .filter((member) => member !== undefined)
                            .map((member) => ({
                                id: member.id,
                                name: member.name,
                                status: member.status,
                                aliases: member.aliases,
                                artistName: artistsById.get(member.artistId)?.name ?? null,
                            })),
                    }));
                return addThumbnail({
                    ...link,
                    positionSeconds: link.positionSeconds ?? getYouTubeTimestampSeconds(link.url),
                    durationSeconds: link.durationSeconds ?? null,
                    artistName: artist?.name ?? null,
                    artistGenre: artist?.genre ?? null,
                    members: linkedMembers,
                    highlights: linkHighlights,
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

    try {
        const positionSeconds = getYouTubeTimestampSeconds(url);
        let metadata: LinkMetadata = {
            title: null as string | null,
            channelName: null as string | null,
            channelId: null as string | null,
            publishedAt: null,
            durationSeconds: null,
            englishSubtitles: null as boolean | null,
            subtitleCheckedAt: null as Date | null,
            subtitleCheckFailed: true,
            playableInEmbed: null,
        };
        try {
            metadata = await fetchLinkMetadata(url);
        } catch {
            // Save the link even when both metadata sources are unavailable.
        }

        const values = {
            url,
            refreshAvailableAt: new Date(Date.now() + REFRESH_COOLDOWN_MS),
            positionSeconds,
            artistId: null,
            description: null,
            rating: null,
            status: positionSeconds === null ? 'to-watch' : 'watching',
            isCollaboration: false,
            ...metadata,
            // The user sees the subtitle status right after adding, so ntfy is
            // only for subtitles that show up later. Marking the link as
            // notified keeps the scheduled check from announcing them.
            subtitleNotifiedAt: metadata.englishSubtitles === true ? new Date() : null,
        };
        const link = (await db
            .insert(linksTable)
            .values(values)
            .onConflictDoNothing({ target: linksTable.url })
            .returning())[0] ?? null;

        if (!link) {
            return context.json({ error: 'This link has already been added.' }, 409);
        }

        return context.json(addThumbnail({
            ...link,
            artistName: null,
            artistGenre: null,
            members: [],
            highlights: [],
        }), 201);
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

// Update user-managed video details.
app.patch('/:id', async (context) => {
    const id = Number(context.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
        return context.json({ error: 'Link not found.' }, 404);
    }

    let body: unknown;
    try {
        body = await context.req.json();
    } catch {
        return context.json({ error: 'Please provide valid video details.' }, 400);
    }

    if (!isLinkDetailsInput(body)) {
        return context.json({ error: 'Please provide valid video details.' }, 400);
    }

    const { rating, status, artistId, memberIds, isCollaboration, keywords } = body;
    if (status === 'watched' && rating === null) {
        return context.json({ error: 'A rating is required when a video is marked as watched.' }, 400);
    }
    if (status === 'watched' && artistId === null) {
        return context.json({ error: 'An artist is required when a video is marked as watched.' }, 400);
    }
    if (status === 'watched' && !body.description?.trim()) {
        return context.json({ error: 'A description is required when a video is marked as watched.' }, 400);
    }
    if (status === 'watched' && memberIds.length === 0) {
        return context.json({ error: 'Select at least one member when a video is marked as watched.' }, 400);
    }
    if (artistId === null && memberIds.length > 0) {
        return context.json({ error: 'Select an artist before assigning members.' }, 400);
    }

    try {
        const [artist] = artistId === null
            ? [null]
            : await db
                .select()
                .from(artistsTable)
                .where(eq(artistsTable.id, artistId))
                .limit(1);
        if (artistId !== null && !artist) {
            return context.json({ error: 'The selected artist does not exist.' }, 404);
        }

        const uniqueMemberIds = [...new Set(memberIds)];
        const uniqueKeywords = [...new Set(keywords)];
        const unknownKeywords = await findMissingKeywords(uniqueKeywords);
        if (unknownKeywords.length > 0) {
            return context.json(unknownKeywordsError(unknownKeywords), 400);
        }
        const selectedMembers = uniqueMemberIds.length > 0
            ? await db.select().from(membersTable).where(inArray(membersTable.id, uniqueMemberIds))
            : [];
        if (selectedMembers.length !== uniqueMemberIds.length) {
            return context.json({ error: 'One or more selected members do not exist.' }, 404);
        }
        if (!isCollaboration && selectedMembers.some((member) => member.artistId !== artistId)) {
            return context.json({ error: 'Selected members must belong to the chosen artist unless this is a collaboration.' }, 400);
        }

        const updatedLink = await db.transaction(async (transaction) => {
            const [savedLink] = await transaction
                .update(linksTable)
                .set({
                    description: body.description,
                    publishedAt: body.publishedAt,
                    rating,
                    status,
                    artistId,
                    isCollaboration,
                    keywords: uniqueKeywords,
                    ...(body.positionSeconds === undefined ? {} : { positionSeconds: body.positionSeconds }),
                })
                .where(eq(linksTable.id, id))
                .returning();
            if (!savedLink) {
                return null;
            }

            await transaction.delete(linkMembersTable).where(eq(linkMembersTable.linkId, id));
            if (uniqueMemberIds.length > 0) {
                await transaction.insert(linkMembersTable).values(
                    uniqueMemberIds.map((memberId) => ({ linkId: id, memberId })),
                );
            }
            return savedLink;
        });
        if (!updatedLink) return context.json({ error: 'Link not found.' }, 404);

        return context.json({
            description: updatedLink.description,
            publishedAt: updatedLink.publishedAt,
            rating: updatedLink.rating,
            status: updatedLink.status,
            artistId: updatedLink.artistId,
            isCollaboration: updatedLink.isCollaboration,
            memberIds: uniqueMemberIds,
            keywords: uniqueKeywords,
            ...(body.positionSeconds === undefined ? {} : { positionSeconds: updatedLink.positionSeconds }),
        });
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

app.post('/:id/highlights', async (context) => {
    const linkId = Number(context.req.param('id'));
    if (!Number.isSafeInteger(linkId) || linkId < 1) {
        return context.json({ error: 'Link not found.' }, 404);
    }

    let body: unknown;
    try {
        body = await context.req.json();
    } catch {
        return context.json({ error: 'Please provide valid highlight details.' }, 400);
    }
    if (!isHighlightInput(body)) {
        return context.json({ error: 'Please provide valid highlight details.' }, 400);
    }

    try {
        const [link] = await db.select().from(linksTable).where(eq(linksTable.id, linkId)).limit(1);
        if (!link) return context.json({ error: 'Link not found.' }, 404);

        const uniqueMemberIds = [...new Set(body.memberIds)];
        const linkedMemberRows = uniqueMemberIds.length > 0
            ? await db.select().from(linkMembersTable).where(eq(linkMembersTable.linkId, linkId))
            : [];
        if (uniqueMemberIds.some((memberId) =>
            !linkedMemberRows.some((linkMember) => linkMember.memberId === memberId),
        )) {
            return context.json({ error: 'Highlight members must be assigned to this video.' }, 400);
        }

        const uniqueKeywords = [...new Set(body.keywords)];
        const unknownKeywords = await findMissingKeywords(uniqueKeywords);
        if (unknownKeywords.length > 0) {
            return context.json(unknownKeywordsError(unknownKeywords), 400);
        }
        const result = await db.transaction(async (transaction) => {
            await transaction.select({ id: linksTable.id })
                .from(linksTable)
                .where(eq(linksTable.id, linkId))
                .for('update');
            const [{ total }] = await transaction.select({ total: count() })
                .from(videoHighlightsTable)
                .where(eq(videoHighlightsTable.linkId, linkId));
            if (total >= MAX_HIGHLIGHTS_PER_LINK) {
                return { highlight: null, limitReached: true };
            }
            const [savedHighlight] = await transaction.insert(videoHighlightsTable).values({
                linkId,
                description: body.description.trim(),
                positionSeconds: body.positionSeconds,
                keywords: uniqueKeywords,
            }).returning();
            if (uniqueMemberIds.length > 0) {
                await transaction.insert(videoHighlightMembersTable).values(
                    uniqueMemberIds.map((memberId) => ({ highlightId: savedHighlight.id, memberId })),
                );
            }
            return { highlight: savedHighlight, limitReached: false };
        });
        if (result.limitReached || !result.highlight) {
            return context.json({ error: `A video can have at most ${MAX_HIGHLIGHTS_PER_LINK} highlights.` }, 400);
        }
        const highlight = result.highlight;
        const selectedMembers = uniqueMemberIds.length > 0
            ? await db.select().from(membersTable).where(inArray(membersTable.id, uniqueMemberIds))
            : [];
        const artists = selectedMembers.length > 0 ? await db.select().from(artistsTable) : [];

        return context.json({
            ...highlight,
            members: selectedMembers.map((member) => ({
                id: member.id,
                name: member.name,
                status: member.status,
                aliases: member.aliases,
                artistName: artists.find((artist) => artist.id === member.artistId)?.name ?? null,
            })),
        }, 201);
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

app.patch('/:id/highlights/:highlightId', async (context) => {
    const linkId = Number(context.req.param('id'));
    const highlightId = Number(context.req.param('highlightId'));
    if (!Number.isSafeInteger(linkId) || linkId < 1 || !Number.isSafeInteger(highlightId) || highlightId < 1) {
        return context.json({ error: 'Highlight not found.' }, 404);
    }

    let body: unknown;
    try {
        body = await context.req.json();
    } catch {
        return context.json({ error: 'Please provide valid highlight details.' }, 400);
    }
    if (!isHighlightInput(body)) {
        return context.json({ error: 'Please provide valid highlight details.' }, 400);
    }

    try {
        const [link] = await db.select().from(linksTable).where(eq(linksTable.id, linkId)).limit(1);
        if (!link) return context.json({ error: 'Link not found.' }, 404);
        const [existingHighlight] = await db.select().from(videoHighlightsTable).where(and(
            eq(videoHighlightsTable.id, highlightId),
            eq(videoHighlightsTable.linkId, linkId),
        )).limit(1);
        if (!existingHighlight) return context.json({ error: 'Highlight not found.' }, 404);

        const uniqueMemberIds = [...new Set(body.memberIds)];
        const linkedMemberRows = uniqueMemberIds.length > 0
            ? await db.select().from(linkMembersTable).where(eq(linkMembersTable.linkId, linkId))
            : [];
        if (uniqueMemberIds.some((memberId) =>
            !linkedMemberRows.some((linkMember) => linkMember.memberId === memberId),
        )) {
            return context.json({ error: 'Highlight members must be assigned to this video.' }, 400);
        }

        const uniqueKeywords = [...new Set(body.keywords)];
        const unknownKeywords = await findMissingKeywords(uniqueKeywords);
        if (unknownKeywords.length > 0) {
            return context.json(unknownKeywordsError(unknownKeywords), 400);
        }
        const savedHighlight = await db.transaction(async (transaction) => {
            const [updatedHighlight] = await transaction.update(videoHighlightsTable).set({
                description: body.description.trim(),
                positionSeconds: body.positionSeconds,
                keywords: uniqueKeywords,
            }).where(and(
                eq(videoHighlightsTable.id, highlightId),
                eq(videoHighlightsTable.linkId, linkId),
            )).returning();
            await transaction.delete(videoHighlightMembersTable)
                .where(eq(videoHighlightMembersTable.highlightId, highlightId));
            if (uniqueMemberIds.length > 0) {
                await transaction.insert(videoHighlightMembersTable).values(
                    uniqueMemberIds.map((memberId) => ({ highlightId, memberId })),
                );
            }
            return updatedHighlight;
        });
        if (!savedHighlight) return context.json({ error: 'Highlight not found.' }, 404);
        const selectedMembers = uniqueMemberIds.length > 0
            ? await db.select().from(membersTable).where(inArray(membersTable.id, uniqueMemberIds))
            : [];
        const artists = selectedMembers.length > 0 ? await db.select().from(artistsTable) : [];

        return context.json({
            ...savedHighlight,
            members: selectedMembers.map((member) => ({
                id: member.id,
                name: member.name,
                status: member.status,
                aliases: member.aliases,
                artistName: artists.find((artist) => artist.id === member.artistId)?.name ?? null,
            })),
        });
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

app.delete('/:id/highlights/:highlightId', async (context) => {
    const linkId = Number(context.req.param('id'));
    const highlightId = Number(context.req.param('highlightId'));
    if (!Number.isSafeInteger(linkId) || linkId < 1 || !Number.isSafeInteger(highlightId) || highlightId < 1) {
        return context.json({ error: 'Highlight not found.' }, 404);
    }

    try {
        const deleted = await db.delete(videoHighlightsTable).where(and(
            eq(videoHighlightsTable.id, highlightId),
            eq(videoHighlightsTable.linkId, linkId),
        )).returning({ id: videoHighlightsTable.id });
        if (deleted.length === 0) return context.json({ error: 'Highlight not found.' }, 404);
        return context.body(null, 204);
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

// Refresh metadata and subtitle status for a saved link.
app.post('/:id/refresh', async (context) => {
    const id = Number(context.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
        return context.json({ error: 'Link not found.' }, 404);
    }

    try {
        const now = new Date();
        const refreshAvailableAt = new Date(now.getTime() + REFRESH_COOLDOWN_MS);
        const [link] = await db
            .update(linksTable)
            .set({ refreshAvailableAt })
            .where(and(
                eq(linksTable.id, id),
                or(
                    isNull(linksTable.refreshAvailableAt),
                    lte(linksTable.refreshAvailableAt, now),
                ),
            ))
            .returning();

        if (!link) {
            const [existingLink] = await db
                .select({ id: linksTable.id, refreshAvailableAt: linksTable.refreshAvailableAt })
                .from(linksTable)
                .where(eq(linksTable.id, id))
                .limit(1);
            if (!existingLink) {
                return context.json({ error: 'Link not found.' }, 404);
            }

            const refreshRemainingMs = Math.max(
                0,
                (existingLink.refreshAvailableAt?.getTime() ?? 0) - Date.now(),
            );
            return context.json({
                error: 'Refresh cooldown active.',
                refreshRemainingMs,
            }, 429, {
                'Retry-After': String(Math.ceil(refreshRemainingMs / 1000)),
            });
        }

        let metadata: LinkMetadata;
        try {
            metadata = await fetchLinkMetadata(link.url, link);
        } catch {
            return context.json({
                error: 'Video metadata could not be refreshed. YouTube is unavailable.',
            }, 502);
        }

        // Like when adding: the user sees the result right away, so subtitles
        // found here are marked as notified instead of sending ntfy.
        let subtitleNotifiedAt = link.subtitleNotifiedAt;
        if (metadata.englishSubtitles === true && !subtitleNotifiedAt) {
            subtitleNotifiedAt = new Date();
        }

        const [updatedLink] = await db
            .update(linksTable)
            .set({ ...metadata, subtitleNotifiedAt })
            .where(eq(linksTable.id, id))
            .returning();
        if (!updatedLink) {
            return context.json({ error: 'Link not found.' }, 404);
        }

        return context.json({
            title: updatedLink.title,
            channelName: updatedLink.channelName,
            channelId: updatedLink.channelId,
            publishedAt: updatedLink.publishedAt,
            durationSeconds: updatedLink.durationSeconds,
            englishSubtitles: updatedLink.englishSubtitles,
            subtitleCheckedAt: updatedLink.subtitleCheckedAt,
            subtitleCheckFailed: updatedLink.subtitleCheckFailed,
            playableInEmbed: updatedLink.playableInEmbed,
        });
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