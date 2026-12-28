import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './db/index.js';
import { newVideosTable, subscriptionSeriesTable, subscriptionsTable } from './db/schema.js';
import { type SavedSubscription, loadNewVideos, loadSubscriptions } from './lib/new-videos.js';
import { checkNewVideoSubtitles } from './lib/new-video-subtitles.js';
import { youtubeRateLimit } from './lib/rate-limit.js';
import { suggestSeries } from './lib/series-suggestions.js';
import { checkSubscription } from './lib/subscription-checker.js';
import { MAX_SERIES_NAME_LENGTH, isInSeries, normalizeTitle } from './lib/subscription-rules.js';
import { loadSubscribableChannels } from './lib/subscriptions.js';
import { jsonBody, positionSeconds } from './lib/validation.js';

// Which channels show their new videos on the Overview, and which of them (ADR 0053).
const app = new Hono();

const NOT_SUBSCRIBED = { error: 'This channel is not subscribed to.' };

const newSubscriptionSchema = z.object({ youtubeChannelId: z.string().trim().min(1).max(100) });

const seriesName = z.string().trim().min(1).max(MAX_SERIES_NAME_LENGTH);
const limitSeconds = positionSeconds.min(1).nullable();

const rulesSchema = z.object({
    series: z.array(z.object({ name: seriesName, action: z.enum(['show', 'hide']) })).max(100),
    everythingElse: z.enum(['length', 'show', 'hide']),
    minSeconds: limitSeconds,
    maxSeconds: limitSeconds,
})
    .refine(({ series }) => new Set(series.map(({ name }) => normalizeTitle(name))).size === series.length)
    .refine(({ minSeconds, maxSeconds }) => minSeconds === null || maxSeconds === null || minSeconds <= maxSeconds);

function toSubscriptionDto(subscription: SavedSubscription, hiddenVideos: Array<{ youtubeChannelId: string }>) {
    const { youtubeChannelId, series, everythingElse, minSeconds, maxSeconds, lastCheckedAt, lastCheckFailed } = subscription;
    return {
        series,
        everythingElse,
        minSeconds,
        maxSeconds,
        hiddenCount: hiddenVideos.filter((video) => video.youtubeChannelId === youtubeChannelId).length,
        lastCheckedAt,
        lastCheckFailed,
    };
}

async function loadSubscriptionDto(youtubeChannelId: string) {
    const [subscriptions, { hidden }] = await Promise.all([loadSubscriptions(), loadNewVideos()]);
    const subscription = subscriptions.get(youtubeChannelId);
    return subscription ? toSubscriptionDto(subscription, hidden) : null;
}

/** The titles of all found videos of a channel, also of saved and dismissed ones: a series is more than what is new. */
async function loadTitles(youtubeChannelId: string): Promise<string[]> {
    const videos = await db
        .select({ title: newVideosTable.title })
        .from(newVideosTable)
        .where(eq(newVideosTable.youtubeChannelId, youtubeChannelId));
    return videos.map((video) => video.title);
}

app.get('/', async (context) => {
    const [channels, subscriptions, { hidden }] = await Promise.all([
        loadSubscribableChannels(),
        loadSubscriptions(),
        loadNewVideos(),
    ]);
    return context.json({
        channels: channels.map((channel) => {
            const subscription = subscriptions.get(channel.youtubeChannelId);
            return {
                ...channel,
                subscription: subscription ? toSubscriptionDto(subscription, hidden) : null,
            };
        }),
    });
});

app.post('/', youtubeRateLimit, jsonBody(newSubscriptionSchema, 'Please provide the YouTube id of a channel.'), async (context) => {
    const { youtubeChannelId } = context.req.valid('json');
    const channels = await loadSubscribableChannels();
    if (!channels.some((channel) => channel.youtubeChannelId === youtubeChannelId)) {
        return context.json({ error: 'This channel is not saved.' }, 404);
    }

    const [newSubscription] = await db
        .insert(subscriptionsTable)
        .values({ youtubeChannelId })
        // A double click: the subscription and its rules stay as they are.
        .onConflictDoNothing()
        .returning();
    if (newSubscription) {
        // At once, or the Overview would stay empty until the next check, over night for 12 hours.
        await checkSubscription(newSubscription);
        // Not awaited: it takes about a second per video, and the bell should answer at once.
        void checkNewVideoSubtitles();
    }
    return context.json(await loadSubscriptionDto(youtubeChannelId), 201);
});

app.put('/:youtubeChannelId', jsonBody(rulesSchema, 'Please provide valid rules: every series once, and a shortest length below the longest.'), async (context) => {
    const youtubeChannelId = context.req.param('youtubeChannelId');
    const { series, ...rules } = context.req.valid('json');

    const isSubscribed = await db.transaction(async (transaction) => {
        const updatedSubscriptions = await transaction
            .update(subscriptionsTable)
            .set(rules)
            .where(eq(subscriptionsTable.youtubeChannelId, youtubeChannelId))
            .returning({ id: subscriptionsTable.youtubeChannelId });
        if (updatedSubscriptions.length === 0) {
            return false;
        }
        await transaction.delete(subscriptionSeriesTable).where(eq(subscriptionSeriesTable.youtubeChannelId, youtubeChannelId));
        if (series.length > 0) {
            await transaction.insert(subscriptionSeriesTable).values(series.map((entry) => ({ ...entry, youtubeChannelId })));
        }
        return true;
    });
    if (!isSubscribed) {
        return context.json(NOT_SUBSCRIBED, 404);
    }
    return context.json(await loadSubscriptionDto(youtubeChannelId));
});

app.delete('/:youtubeChannelId', async (context) => {
    const deletedSubscriptions = await db
        .delete(subscriptionsTable)
        .where(eq(subscriptionsTable.youtubeChannelId, context.req.param('youtubeChannelId')))
        .returning({ id: subscriptionsTable.youtubeChannelId });
    if (deletedSubscriptions.length === 0) {
        return context.json(NOT_SUBSCRIBED, 404);
    }
    return context.body(null, 204);
});

app.get('/:youtubeChannelId/hidden-videos', async (context) => {
    const youtubeChannelId = context.req.param('youtubeChannelId');
    const [subscriptions, { hidden }] = await Promise.all([loadSubscriptions(), loadNewVideos()]);
    if (!subscriptions.has(youtubeChannelId)) {
        return context.json(NOT_SUBSCRIBED, 404);
    }
    return context.json({ videos: hidden.filter((video) => video.youtubeChannelId === youtubeChannelId) });
});

app.get('/:youtubeChannelId/series-suggestions', async (context) => {
    const youtubeChannelId = context.req.param('youtubeChannelId');
    const [subscriptions, titles] = await Promise.all([loadSubscriptions(), loadTitles(youtubeChannelId)]);
    const subscription = subscriptions.get(youtubeChannelId);
    if (!subscription) {
        return context.json(NOT_SUBSCRIBED, 404);
    }
    return context.json({ suggestions: suggestSeries(titles, subscription.series.map(({ name }) => name)) });
});

const matchesQuery = zValidator('query', z.object({ text: seriesName }), (result, context) => {
    if (!result.success) {
        return context.json({ error: 'Please provide a text of up to 100 characters.' }, 400);
    }
});

// A GET, although it is a preview of saving: every successful POST makes all open pages reload (ADR 0016).
app.get('/:youtubeChannelId/matches', matchesQuery, async (context) => {
    const youtubeChannelId = context.req.param('youtubeChannelId');
    const { text } = context.req.valid('query');
    const [subscriptions, titles] = await Promise.all([loadSubscriptions(), loadTitles(youtubeChannelId)]);
    if (!subscriptions.has(youtubeChannelId)) {
        return context.json(NOT_SUBSCRIBED, 404);
    }
    return context.json({
        matchCount: titles.filter((title) => isInSeries(title, text)).length,
        videoCount: titles.length,
    });
});

export default app;
