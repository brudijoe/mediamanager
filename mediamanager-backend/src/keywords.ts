import { Hono } from 'hono';
import { asc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './db/index.js';
import { keywordsTable, linksTable, videoHighlightsTable } from './db/schema.js';
import {
    countKeywordUsage,
    DEFAULT_KEYWORDS,
    findUnknownKeywords,
    normalizeKeywordName,
} from './lib/keywords.js';

const app = new Hono();

const INVALID_NAME_ERROR = 'Please enter a keyword with 1 to 40 characters.';

function parseId(value: string): number | null {
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id < 1) {
        return null;
    }
    return id;
}

async function readName(request: Request): Promise<string | null> {
    try {
        const body = await request.json() as { name?: unknown };
        return normalizeKeywordName(body?.name);
    } catch {
        return null;
    }
}

async function findKeywordByName(name: string) {
    const [keyword] = await db.select().from(keywordsTable).where(eq(keywordsTable.name, name)).limit(1);
    return keyword;
}

// All keywords with how often they are used, so rarely used ones are easy to spot.
app.get('/', async (context) => {
    try {
        const [keywords, links, highlights] = await Promise.all([
            db.select().from(keywordsTable).orderBy(asc(keywordsTable.name)),
            db.select({ id: linksTable.id, keywords: linksTable.keywords }).from(linksTable),
            db.select({ linkId: videoHighlightsTable.linkId, keywords: videoHighlightsTable.keywords })
                .from(videoHighlightsTable),
        ]);
        const usage = countKeywordUsage(keywords.map((keyword) => keyword.name), links, highlights);

        return context.json({
            keywords: keywords.map((keyword) => ({
                id: keyword.id,
                name: keyword.name,
                ...usage.get(keyword.name)!,
            })),
        });
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

app.post('/', async (context) => {
    const name = await readName(context.req.raw);
    if (!name) {
        return context.json({ error: INVALID_NAME_ERROR }, 400);
    }

    try {
        if (await findKeywordByName(name)) {
            return context.json({ error: `The keyword "${name}" already exists.` }, 409);
        }
        const [keyword] = await db.insert(keywordsTable).values({ name }).returning();
        return context.json({ id: keyword.id, name: keyword.name, videoCount: 0, highlightCount: 0 }, 201);
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

// Renaming also renames the keyword on every video and highlight.
app.patch('/:id', async (context) => {
    const id = parseId(context.req.param('id'));
    if (id === null) {
        return context.json({ error: 'Keyword not found.' }, 404);
    }
    const newName = await readName(context.req.raw);
    if (!newName) {
        return context.json({ error: INVALID_NAME_ERROR }, 400);
    }

    try {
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
            await transaction.update(linksTable)
                .set({
                    keywords: sql`array_replace(${linksTable.keywords}, ${oldName}::text, ${newName}::text)`,
                    // A keyword rename is not an edit of the video, so its date stays.
                    updatedAt: sql`${linksTable.updatedAt}`,
                })
                .where(sql`${oldName}::text = any(${linksTable.keywords})`);
            await transaction.update(videoHighlightsTable)
                .set({
                    keywords: sql`array_replace(${videoHighlightsTable.keywords}, ${oldName}::text, ${newName}::text)`,
                    updatedAt: sql`${videoHighlightsTable.updatedAt}`,
                })
                .where(sql`${oldName}::text = any(${videoHighlightsTable.keywords})`);
        });

        return context.json({ id, name: newName });
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

// There is no DELETE route on purpose: keywords cannot be deleted while the
// existing videos are still being tagged. A rename keeps all tagged videos.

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
    const [existing, links, highlights] = await Promise.all([
        db.select({ name: keywordsTable.name }).from(keywordsTable),
        db.select({ keywords: linksTable.keywords }).from(linksTable),
        db.select({ keywords: videoHighlightsTable.keywords }).from(videoHighlightsTable),
    ]);
    const usedNames = [...links, ...highlights].flatMap((row) => row.keywords);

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
