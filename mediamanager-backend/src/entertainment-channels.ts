import { Hono } from 'hono';
import { z } from 'zod';
import { and, asc, eq, inArray, isNotNull } from 'drizzle-orm';
import { db } from './db/index.js';
import { entertainmentChannelsTable, videosTable } from './db/schema.js';
import { averageRating } from './lib/average-rating.js';
import { SEEN_STATUSES } from './lib/seen-videos.js';
import { removeImage } from './lib/images.js';
import { youtubeRateLimit } from './lib/rate-limit.js';
import { deleteUnusedSubscriptions } from './lib/subscriptions.js';
import { idParams, jsonBody } from './lib/validation.js';
import { storeChannelImage, youtubeChannelUrl } from './lib/youtube-channel.js';
import { fetchYouTubeDataApiChannelInfo, type YouTubeDataApiChannelInfo } from './lib/youtube-data-api.js';

// Channels outside "Artists", e.g. variety shows (ADR 0035).
const app = new Hono();

const newChannelSchema = z.object({ url: youtubeChannelUrl });
const channelStatusSchema = z.object({ status: z.enum(['active', 'inactive']) });

async function findByYouTubeChannelId(youtubeChannelId: string) {
    const [channel] = await db
        .select({ id: entertainmentChannelsTable.id })
        .from(entertainmentChannelsTable)
        .where(eq(entertainmentChannelsTable.youtubeChannelId, youtubeChannelId))
        .limit(1);
    return channel;
}

// The id lets the app offer "Go to channel" instead of a dead end.
function alreadyAddedError(channelId: number) {
    return { error: 'This YouTube channel has already been added.', channelId };
}

app.get('/', async (context) => {
    const [channels, videoRatings] = await Promise.all([
        db.select().from(entertainmentChannelsTable).orderBy(asc(entertainmentChannelsTable.name)),
        db.select({ channelId: videosTable.channelId, rating: videosTable.rating })
            .from(videosTable)
            .where(and(inArray(videosTable.status, SEEN_STATUSES), isNotNull(videosTable.rating))),
    ]);
    return context.json({
        channels: channels.map((channel) => ({
            ...channel,
            rating: averageRating(videoRatings.filter((video) => video.channelId === channel.youtubeChannelId)),
        })),
    });
});

app.post('/', youtubeRateLimit, jsonBody(newChannelSchema, 'Please provide a valid YouTube channel URL.'), async (context) => {
    const { url } = context.req.valid('json');

    let info: YouTubeDataApiChannelInfo | null = null;
    try {
        info = await fetchYouTubeDataApiChannelInfo(url);
    } catch (error) {
        console.error('Could not retrieve the YouTube channel through the Data API:', error);
    }
    // Unlike an artist's channel it cannot be saved without YouTube's answer: only the
    // channel id connects it to its videos.
    if (!info?.id || !info.name) {
        return context.json({ error: 'YouTube did not return this channel. Check the link or try again later.' }, 502);
    }

    const existing = await findByYouTubeChannelId(info.id);
    if (existing) {
        return context.json(alreadyAddedError(existing.id), 409);
    }

    const imageFile = await storeChannelImage(info.thumbnailUrl);
    const [channel] = await db
        .insert(entertainmentChannelsTable)
        .values({ name: info.name, url, youtubeChannelId: info.id, imageFile })
        .onConflictDoNothing()
        .returning();
    if (!channel) {
        // Added in the meantime, e.g. by a double click: the new picture is not needed.
        await removeImage(imageFile);
        const sameChannel = await findByYouTubeChannelId(info.id);
        return context.json(alreadyAddedError(sameChannel.id), 409);
    }
    return context.json(channel, 201);
});

// Only the status: the link belongs to the channel it was added with. Another channel is added, not edited.
app.patch('/:id', idParams(['id'], 'YouTube channel not found.'), jsonBody(channelStatusSchema, 'Please provide a valid status.'), async (context) => {
    const { id } = context.req.valid('param');
    const { status } = context.req.valid('json');

    const [channel] = await db
        .update(entertainmentChannelsTable)
        .set({ status })
        .where(eq(entertainmentChannelsTable.id, id))
        .returning();
    if (!channel) {
        return context.json({ error: 'YouTube channel not found.' }, 404);
    }
    return context.json(channel);
});

// Only the channel is removed: its videos stay, and they are back once it is added again.
app.delete('/:id', idParams(['id'], 'YouTube channel not found.'), async (context) => {
    const { id } = context.req.valid('param');

    const [channel] = await db
        .delete(entertainmentChannelsTable)
        .where(eq(entertainmentChannelsTable.id, id))
        .returning({ imageFile: entertainmentChannelsTable.imageFile });
    if (!channel) {
        return context.json({ error: 'YouTube channel not found.' }, 404);
    }
    await deleteUnusedSubscriptions(db);
    await removeImage(channel.imageFile);
    return context.body(null, 204);
});

export default app;
