import { Hono, type Context } from 'hono';
import { addMinutes } from 'date-fns';
import { and, eq, isNull, lte, or } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './db/index.js';
import { newVideosTable } from './db/schema.js';
import { hideSeriesOfVideo } from './lib/hide-series.js';
import { checkNewVideo, saveFailedCheck } from './lib/new-video-subtitles.js';
import { loadNewVideos, loadTitles } from './lib/new-videos.js';
import { youtubeRateLimit } from './lib/rate-limit.js';
import { REFRESH_COOLDOWN_MINUTES, cooldownResponse } from './lib/refresh-cooldown.js';
import { suggestSeriesOfTitle } from './lib/series-suggestions.js';
import { MAX_SERIES } from './lib/subscription-rules.js';
import { jsonBody, seriesName } from './lib/validation.js';

// The new videos of the subscribed channels, shown on the Overview (ADR 0053).
const app = new Hono();

const NOT_FOUND = { error: 'New video not found.' };

app.get('/', async (context) => {
    const { shown } = await loadNewVideos();
    return context.json({ videos: shown });
});

// Also for a dismissed video: its series is hidden from there.
app.get('/:youtubeVideoId/series-suggestions', async (context) => {
    const [video] = await db
        .select({ title: newVideosTable.title, youtubeChannelId: newVideosTable.youtubeChannelId })
        .from(newVideosTable)
        .where(eq(newVideosTable.youtubeVideoId, context.req.param('youtubeVideoId')));
    if (!video) {
        return context.json(NOT_FOUND, 404);
    }
    return context.json({ suggestions: suggestSeriesOfTitle(video.title, await loadTitles(video.youtubeChannelId)) });
});

const hiddenSeriesSchema = z.object({ name: seriesName });

app.put('/:youtubeVideoId/hidden-series', jsonBody(hiddenSeriesSchema, 'Please provide a text of up to 100 characters.'), async (context) => {
    const result = await hideSeriesOfVideo(context.req.param('youtubeVideoId'), context.req.valid('json').name);
    if (result === 'not-found') {
        return context.json(NOT_FOUND, 404);
    }
    if (result === 'too-many') {
        return context.json({ error: `A channel can have up to ${MAX_SERIES} series.` }, 400);
    }
    return context.body(null, 204);
});

async function saveDismissedAt(context: Context, youtubeVideoId: string, dismissedAt: Date | null) {
    const updatedVideos = await db
        .update(newVideosTable)
        .set({ dismissedAt })
        .where(eq(newVideosTable.youtubeVideoId, youtubeVideoId))
        .returning({ id: newVideosTable.youtubeVideoId });
    if (updatedVideos.length === 0) {
        return context.json(NOT_FOUND, 404);
    }
    return context.body(null, 204);
}

app.put('/:youtubeVideoId/dismissed', (context) => saveDismissedAt(context, context.req.param('youtubeVideoId'), new Date()));

app.delete('/:youtubeVideoId/dismissed', (context) => saveDismissedAt(context, context.req.param('youtubeVideoId'), null));

// Looks for English subtitles again, like POST /videos/:id/refresh for a saved video.
app.post('/:youtubeVideoId/refresh', youtubeRateLimit, async (context) => {
    const youtubeVideoId = context.req.param('youtubeVideoId');
    const isRequestedVideo = eq(newVideosTable.youtubeVideoId, youtubeVideoId);
    const now = new Date();

    // Checks and starts the cooldown in one statement, so two clicks at once ask YouTube only once.
    const [video] = await db
        .update(newVideosTable)
        .set({ refreshAvailableAt: addMinutes(now, REFRESH_COOLDOWN_MINUTES) })
        .where(and(
            isRequestedVideo,
            or(isNull(newVideosTable.refreshAvailableAt), lte(newVideosTable.refreshAvailableAt, now)),
        ))
        .returning();
    if (!video) {
        const [waitingVideo] = await db
            .select({ refreshAvailableAt: newVideosTable.refreshAvailableAt })
            .from(newVideosTable)
            .where(isRequestedVideo);
        if (!waitingVideo) {
            return context.json(NOT_FOUND, 404);
        }
        return cooldownResponse(context, waitingVideo.refreshAvailableAt);
    }

    try {
        await checkNewVideo(video);
    } catch (error) {
        // No error for the user: the video then says that the check was not possible.
        console.error(`Could not refresh new video ${youtubeVideoId}:`, error);
        await saveFailedCheck(youtubeVideoId);
    }
    return context.body(null, 204);
});

export default app;
