import { Hono, type Context } from 'hono';
import { eq } from 'drizzle-orm';
import { db } from './db/index.js';
import { newVideosTable } from './db/schema.js';
import { loadNewVideos } from './lib/new-videos.js';

// The new videos of the subscribed channels, shown on the Overview (ADR 0053).
const app = new Hono();

app.get('/', async (context) => {
    const { shown } = await loadNewVideos();
    return context.json({ videos: shown });
});

async function saveDismissedAt(context: Context, youtubeVideoId: string, dismissedAt: Date | null) {
    const updatedVideos = await db
        .update(newVideosTable)
        .set({ dismissedAt })
        .where(eq(newVideosTable.youtubeVideoId, youtubeVideoId))
        .returning({ id: newVideosTable.youtubeVideoId });
    if (updatedVideos.length === 0) {
        return context.json({ error: 'New video not found.' }, 404);
    }
    return context.body(null, 204);
}

app.put('/:youtubeVideoId/dismissed', (context) => saveDismissedAt(context, context.req.param('youtubeVideoId'), new Date()));

app.delete('/:youtubeVideoId/dismissed', (context) => saveDismissedAt(context, context.req.param('youtubeVideoId'), null));

export default app;
