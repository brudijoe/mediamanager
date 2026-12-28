import { isBefore, subDays } from 'date-fns';
import { asc, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../db/index.js';
import { newVideosTable, subscriptionSeriesTable, subscriptionsTable, videosTable } from '../db/schema.js';
import { refreshRemainingMsUntil } from './refresh-cooldown.js';
import { type HiddenReason, type SubscriptionRules, applySubscriptionRules } from './subscription-rules.js';
import { loadSubscribableChannels } from './subscriptions.js';
import { hasEnglishSubtitlesInTitle, needsSubtitles } from './title-subtitles.js';
import { getYouTubeThumbnailUrl, getYouTubeVideoId, getYouTubeVideoUrl } from './youtube.js';

// A new subscription starts with the last days only, not with a month of videos.
const DAYS_BEFORE_SUBSCRIBING = 7;

type NewVideo = {
    youtubeVideoId: string;
    url: string;
    title: string;
    thumbnailUrl: string;
    publishedAt: Date;
    durationSeconds: number | null;
    youtubeChannelId: string;
    channelName: string;
    /** Whose channel it is, more than one when it is saved for several; empty for Entertainment. */
    artists: Array<{ id: number; name: string }>;
    subtitlesNeeded: boolean;
    /** Null while it is not known. */
    englishSubtitles: boolean | null;
    subtitleCheckFailed: boolean;
    refreshRemainingMs: number;
};

type HiddenVideo = NewVideo & { reason: HiddenReason; seriesName: string | null };

export type SavedSubscription = typeof subscriptionsTable.$inferSelect & Pick<SubscriptionRules, 'series'>;

/** All subscriptions with their series, by the id of the channel. */
export async function loadSubscriptions(): Promise<Map<string, SavedSubscription>> {
    const [subscriptions, series] = await Promise.all([
        db.select().from(subscriptionsTable),
        db.select().from(subscriptionSeriesTable).orderBy(asc(subscriptionSeriesTable.id)),
    ]);
    return new Map(subscriptions.map((subscription) => [subscription.youtubeChannelId, {
        ...subscription,
        series: series
            .filter((entry) => entry.youtubeChannelId === subscription.youtubeChannelId)
            .map(({ name, action }) => ({ name, action })),
    }]));
}

/** The titles of all found videos of a channel, also of saved and dismissed ones: a series is more than what is new. */
export async function loadTitles(youtubeChannelId: string): Promise<string[]> {
    const videos = await db
        .select({ title: newVideosTable.title })
        .from(newVideosTable)
        .where(eq(newVideosTable.youtubeChannelId, youtubeChannelId));
    return videos.map((video) => video.title);
}

async function loadSavedYouTubeIds(): Promise<Set<string | null>> {
    const videos = await db.select({ url: videosTable.url }).from(videosTable);
    return new Set(videos.map((video) => getYouTubeVideoId(video.url)));
}

/**
 * The videos the user has not decided about yet (neither saved nor dismissed), newest first,
 * split by the rules of their channel. The rules are applied here on every read (ADR 0053).
 */
export async function loadNewVideos(): Promise<{ shown: NewVideo[]; hidden: HiddenVideo[] }> {
    const [videos, subscriptions, channels, savedYouTubeIds] = await Promise.all([
        db.select().from(newVideosTable).where(isNull(newVideosTable.dismissedAt)).orderBy(desc(newVideosTable.publishedAt)),
        loadSubscriptions(),
        loadSubscribableChannels(),
        loadSavedYouTubeIds(),
    ]);
    const channelsById = new Map(channels.map((channel) => [channel.youtubeChannelId, channel]));

    const shown: NewVideo[] = [];
    const hidden: HiddenVideo[] = [];
    for (const video of videos) {
        const subscription = subscriptions.get(video.youtubeChannelId);
        const channel = channelsById.get(video.youtubeChannelId);
        // Unsubscribed or deleted while this was loading.
        if (!subscription || !channel) {
            continue;
        }
        if (savedYouTubeIds.has(video.youtubeVideoId)) {
            continue;
        }
        if (isBefore(video.publishedAt, subDays(subscription.createdAt, DAYS_BEFORE_SUBSCRIBING))) {
            continue;
        }

        const url = getYouTubeVideoUrl(video.youtubeVideoId);
        const newVideo: NewVideo = {
            youtubeVideoId: video.youtubeVideoId,
            url,
            title: video.title,
            thumbnailUrl: getYouTubeThumbnailUrl(url)!,
            publishedAt: video.publishedAt,
            durationSeconds: video.durationSeconds,
            youtubeChannelId: video.youtubeChannelId,
            channelName: channel.name,
            artists: channel.artists.map(({ id, name }) => ({ id, name })),
            subtitlesNeeded: needsSubtitles(video.title),
            // Subtitles burned into the picture are only named in the title (ADR 0010).
            englishSubtitles: hasEnglishSubtitlesInTitle(video.title) || video.englishSubtitles,
            subtitleCheckFailed: video.subtitleCheckFailed,
            refreshRemainingMs: refreshRemainingMsUntil(video.refreshAvailableAt),
        };
        const decision = applySubscriptionRules(video, subscription);
        if (decision.isShown) {
            shown.push(newVideo);
        } else {
            hidden.push({ ...newVideo, reason: decision.reason, seriesName: decision.seriesName });
        }
    }
    return { shown, hidden };
}
