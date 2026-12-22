import { Hono } from 'hono';
import { z } from 'zod';
import { and, arrayContains, asc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './db/index.js';
import { keywordsTable, videosTable, videoHighlightsTable } from './db/schema.js';
import {
    countKeywordUsage,
    DEFAULT_KEYWORDS,
    findUnknownKeywords,
    normalizeKeywordName,
} from './lib/keywords.js';
import { jsonBody } from './lib/validation.js';

const app = new Hono();

const INVALID_NAME_ERROR = 'Please enter a keyword with 1 to 40 characters.';

function parseId(value: string): number | null {
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id < 1) {
        return null;
    }
    return id;
}

const keywordSchema = z.object({
    // pipe(z.string()) rejects the null that normalizeKeywordName returns for unusable names.
    name: z.string().transform(normalizeKeywordName).pipe(z.string()),
});

async function findKeywordByName(name: string) {
    const [keyword] = await db.select().from(keywordsTable).where(eq(keywordsTable.name, name)).limit(1);
    return keyword;
}

// All keywords with how often they are used, so rarely used ones are easy to spot.
app.get('/', async (context) => {
    const [keywords, videos, highlights] = await Promise.all([
        db.select().from(keywordsTable).orderBy(asc(keywordsTable.name)),
        db.select({ id: videosTable.id, keywords: videosTable.keywords }).from(videosTable),
        db.select({ videoId: videoHighlightsTable.videoId, keywords: videoHighlightsTable.keywords })
            .from(videoHighlightsTable),
    ]);
    const usage = countKeywordUsage(keywords.map((keyword) => keyword.name), videos, highlights);

    return context.json({
        keywords: keywords.map((keyword) => ({
            id: keyword.id,
            name: keyword.name,
            ...usage.get(keyword.name)!,
        })),
    });
});

app.post('/', jsonBody(keywordSchema, INVALID_NAME_ERROR), async (context) => {
    const { name } = context.req.valid('json');

    if (await findKeywordByName(name)) {
        return context.json({ error: `The keyword "${name}" already exists.` }, 409);
    }
    const [keyword] = await db.insert(keywordsTable).values({ name }).returning();
    return context.json({ id: keyword.id, name: keyword.name, videoCount: 0, highlightCount: 0 }, 201);
});

// Renaming also renames the keyword on every video and highlight.
app.patch('/:id', jsonBody(keywordSchema, INVALID_NAME_ERROR), async (context) => {
    const id = parseId(context.req.param('id'));
    if (id === null) {
        return context.json({ error: 'Keyword not found.' }, 404);
    }
    const newName = context.req.valid('json').name;

    const [keyword] = await db.select().from(keywordsTable).where(eq(keywordsTable.id, id)).limit(1);
    if (!keyword) {
        return context.json({ error: 'Keyword not found.' }, 404);
    }
    const oldName = keyword.name;
    if (newName !== oldName && await findKeywordByName(newName)) {
        return context.json({ error: `The keyword "${newName}" already exists.` }, 409);
    }

    await db.transaction(async (transaction) => {
        await transaction.update(keywordsTable).set({ name: newName }).where(eq(keywordsTable.id, id));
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

    return context.json({ id, name: newName });
});

// Only an unused keyword can be deleted (ADR 0015), so no video or highlight
// changes. The check is part of the DELETE itself, so a video that gets the
// keyword in the meantime cannot lose it.
app.delete('/:id', async (context) => {
    const id = parseId(context.req.param('id'));
    if (id === null) {
        return context.json({ error: 'Keyword not found.' }, 404);
    }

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
