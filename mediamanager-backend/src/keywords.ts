import { Hono } from 'hono';
import { z } from 'zod';
import { and, arrayContains, asc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './db/index.js';
import { entertainmentChannelsTable, keywordsTable, videosTable, videoHighlightsTable } from './db/schema.js';
import {
    DEFAULT_KEYWORDS,
    findKeywordUsage,
    findUnknownKeywords,
    KEYWORD_GROUPS,
    normalizeKeywordName,
    type TaggedVideo,
} from './lib/keywords.js';
import { idParams, jsonBody } from './lib/validation.js';

const app = new Hono();

const INVALID_KEYWORD_ERROR = 'Please enter a keyword with 1 to 40 characters and choose at least one group.';

const keywordSchema = z.object({
    // pipe(z.string()) rejects the null that normalizeKeywordName returns for unusable names.
    name: z.string().transform(normalizeKeywordName).pipe(z.string()),
    groups: z.array(z.enum(KEYWORD_GROUPS)).min(1)
        // Without duplicates and always in the same order.
        .transform((groups) => KEYWORD_GROUPS.filter((group) => groups.includes(group))),
});

async function findKeywordByName(name: string) {
    const [keyword] = await db.select().from(keywordsTable).where(eq(keywordsTable.name, name)).limit(1);
    return keyword;
}

/** The videos with their highlights, as far as they decide how a keyword is used. */
async function loadTaggedVideos(): Promise<TaggedVideo[]> {
    const [videos, highlights, entertainmentChannels] = await Promise.all([
        db.select({
            id: videosTable.id,
            keywords: videosTable.keywords,
            artistId: videosTable.artistId,
            channelId: videosTable.channelId,
        }).from(videosTable).orderBy(asc(videosTable.id)),
        db.select({ id: videoHighlightsTable.id, videoId: videoHighlightsTable.videoId, keywords: videoHighlightsTable.keywords })
            .from(videoHighlightsTable).orderBy(asc(videoHighlightsTable.id)),
        db.select({ youtubeChannelId: entertainmentChannelsTable.youtubeChannelId }).from(entertainmentChannelsTable),
    ]);
    return videos.map((video) => ({
        id: video.id,
        keywords: video.keywords,
        hasArtist: video.artistId !== null,
        inEntertainment: entertainmentChannels.some((channel) => channel.youtubeChannelId === video.channelId),
        highlights: highlights.filter((highlight) => highlight.videoId === video.id),
    }));
}

// All keywords with what uses them, so rarely used ones are easy to spot.
app.get('/', async (context) => {
    const [keywords, videos] = await Promise.all([
        db.select().from(keywordsTable).orderBy(asc(keywordsTable.name)),
        loadTaggedVideos(),
    ]);

    return context.json({
        keywords: keywords.map((keyword) => ({
            id: keyword.id,
            name: keyword.name,
            groups: keyword.groups,
            ...findKeywordUsage(keyword, videos),
        })),
    });
});

app.post('/', jsonBody(keywordSchema, INVALID_KEYWORD_ERROR), async (context) => {
    const { name, groups } = context.req.valid('json');

    if (await findKeywordByName(name)) {
        return context.json({ error: `The keyword "${name}" already exists.` }, 409);
    }
    const [keyword] = await db.insert(keywordsTable).values({ name, groups }).returning();
    return context.json({ id: keyword.id, name: keyword.name, groups: keyword.groups, ...findKeywordUsage(keyword, []) }, 201);
});

// Renaming also renames the keyword on every video and highlight. The groups only decide
// where a keyword is offered, so items that already have it keep it (ADR 0036).
app.patch('/:id', idParams(['id'], 'Keyword not found.'), jsonBody(keywordSchema, INVALID_KEYWORD_ERROR), async (context) => {
    const { id } = context.req.valid('param');
    const { name: newName, groups } = context.req.valid('json');

    const [keyword] = await db.select().from(keywordsTable).where(eq(keywordsTable.id, id)).limit(1);
    if (!keyword) {
        return context.json({ error: 'Keyword not found.' }, 404);
    }
    const oldName = keyword.name;
    if (newName !== oldName && await findKeywordByName(newName)) {
        return context.json({ error: `The keyword "${newName}" already exists.` }, 409);
    }

    await db.transaction(async (transaction) => {
        await transaction.update(keywordsTable).set({ name: newName, groups }).where(eq(keywordsTable.id, id));
        // Only the groups changed: no video or highlight has to be written.
        if (newName === oldName) {
            return;
        }
        await transaction.update(videosTable)
            .set({
                keywords: sql`array_replace(${videosTable.keywords}, ${oldName}::text, ${newName}::text)`,
                // A keyword rename is not an edit of the video, so its date stays.
                updatedAt: sql`${videosTable.updatedAt}`,
            })
            .where(arrayContains(videosTable.keywords, [oldName]));
        await transaction.update(videoHighlightsTable)
            .set({
                keywords: sql`array_replace(${videoHighlightsTable.keywords}, ${oldName}::text, ${newName}::text)`,
                updatedAt: sql`${videoHighlightsTable.updatedAt}`,
            })
            .where(arrayContains(videoHighlightsTable.keywords, [oldName]));
    });

    return context.json({ id, name: newName, groups });
});

// Only an unused keyword can be deleted (ADR 0015), so no video or highlight
// changes. The check is part of the DELETE itself, so a video that gets the
// keyword in the meantime cannot lose it.
app.delete('/:id', idParams(['id'], 'Keyword not found.'), async (context) => {
    const { id } = context.req.valid('param');

    const deleted = await db.delete(keywordsTable)
        .where(and(
            eq(keywordsTable.id, id),
            sql`not exists (select 1 from ${videosTable} where ${keywordsTable.name} = any(${videosTable.keywords}))`,
            sql`not exists (select 1 from ${videoHighlightsTable} where ${keywordsTable.name} = any(${videoHighlightsTable.keywords}))`,
        ))
        .returning({ id: keywordsTable.id });
    if (deleted.length > 0) {
        return context.body(null, 204);
    }

    const [keyword] = await db.select().from(keywordsTable).where(eq(keywordsTable.id, id)).limit(1);
    if (!keyword) {
        return context.json({ error: 'Keyword not found.' }, 404);
    }
    return context.json({ error: `The keyword "${keyword.name}" is still used and cannot be deleted.` }, 409);
});

/** Returns the keywords from the list that do not exist in the keywords table. */
export async function findMissingKeywords(names: string[]): Promise<string[]> {
    if (names.length === 0) {
        return [];
    }
    const existing = await db.select({ name: keywordsTable.name })
        .from(keywordsTable)
        .where(inArray(keywordsTable.name, names));
    return findUnknownKeywords(names, existing.map((keyword) => keyword.name));
}

/**
 * Runs at startup. Fills an empty keywords table with the default keywords, and
 * adds keywords that videos or highlights use but the table is missing. Without
 * that, such a video could not be saved anymore.
 */
export async function ensureKeywords() {
    const [existing, videos, highlights] = await Promise.all([
        db.select({ name: keywordsTable.name }).from(keywordsTable),
        db.select({ keywords: videosTable.keywords }).from(videosTable),
        db.select({ keywords: videoHighlightsTable.keywords }).from(videoHighlightsTable),
    ]);
    const usedNames = [...videos, ...highlights].flatMap((row) => row.keywords);

    let wantedNames = usedNames;
    if (existing.length === 0) {
        wantedNames = [...DEFAULT_KEYWORDS, ...usedNames];
    }
    const missingNames = findUnknownKeywords(
        [...new Set(wantedNames)],
        existing.map((keyword) => keyword.name),
    );
    if (missingNames.length === 0) {
        return;
    }
    await db.insert(keywordsTable)
        .values(missingNames.map((name) => ({ name })))
        .onConflictDoNothing();
}

export default app;
