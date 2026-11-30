import { Hono } from 'hono';
import { asc, eq } from 'drizzle-orm';
import { db } from './db/index.js';
import { linksTable } from './db/schema.js';
import { getYouTubeThumbnailUrl, getYouTubeVideoId } from './lib/youtube.js';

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
        const links = await db
            .select()
            .from(linksTable)
            .orderBy(asc(linksTable.id))
            .limit(100);

        return context.json({ links: links.map(addThumbnail) });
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
        const [link] = await db
            .insert(linksTable)
            .values({ url })
            .onConflictDoNothing({ target: linksTable.url })
            .returning();

        if (!link) {
            return context.json({ error: 'This link has already been added.' }, 409);
        }

        return context.json(addThumbnail(link), 201);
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