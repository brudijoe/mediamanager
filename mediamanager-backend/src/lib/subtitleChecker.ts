import { addDays, differenceInMilliseconds, isAfter, set } from 'date-fns';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../db/index.js';
import { videosTable } from '../db/schema.js';
import { broadcastChanged } from './live-updates.js';
import { isSeen } from './seen-videos.js';
import { sendNotification } from './notify.js';
import { hasEnglishSubtitlesInTitle, needsSubtitles } from './title-subtitles.js';
import { fetchYouTubeVideoInfo, YouTubeRateLimitError } from './youtube-video-info.js';

const notificationsInFlight = new Set<number>();

async function notifyAvailableSubtitles(video: typeof videosTable.$inferSelect): Promise<void> {
    // Subtitles named in the title were there from the start, so there is
    // nothing new to tell the user.
    if (hasEnglishSubtitlesInTitle(video.title)) {
        return;
    }

    // Nobody waits for subtitles on a video that is not Korean.
    if (!needsSubtitles(video.title)) {
        return;
    }

    if (
        video.englishSubtitles !== true
        || video.subtitleCheckFailed
        || video.subtitleNotifiedAt
        || notificationsInFlight.has(video.id)
    ) {
        return;
    }

    notificationsInFlight.add(video.id);
    try {
        try {
            await sendNotification({
                title: video.title ?? '',
                channelName: video.channelName,
                url: video.url,
            });
        } catch (error) {
            console.error(`Could not send subtitle notification for video ${video.id}:`, error);
            return;
        }

        try {
            await db
                .update(videosTable)
                .set({ subtitleNotifiedAt: new Date() })
                .where(and(
                    eq(videosTable.id, video.id),
                    isNull(videosTable.subtitleNotifiedAt),
                ))
                .returning();
        } catch (error) {
            console.error(`Could not record subtitle notification for video ${video.id}:`, error);
        }
    } catch (error) {
        console.error(`Could not process subtitle notification for video ${video.id}:`, error);
    } finally {
        notificationsInFlight.delete(video.id);
    }
}

export async function checkVideo(id: number) {
    const [video] = await db
        .select()
        .from(videosTable)
        .where(eq(videosTable.id, id))
        .limit(1);

    if (!video) return null;

    let info: Awaited<ReturnType<typeof fetchYouTubeVideoInfo>>;
    try {
        info = await fetchYouTubeVideoInfo(video.url);
    } catch (error) {
        // Throttling says nothing about the video, so it must not show
        // "check not possible"; the next check simply tries again.
        if (!(error instanceof YouTubeRateLimitError)) {
            await db
                .update(videosTable)
                .set({ subtitleCheckFailed: true })
                .where(eq(videosTable.id, id));
        }
        throw error;
    }

    const [checkedVideo] = await db
        .update(videosTable)
        .set({
            title: info.title ?? video.title,
            channelName: info.channelName ?? video.channelName,
            englishSubtitles: info.englishSubtitles || hasEnglishSubtitlesInTitle(info.title ?? video.title),
            subtitleCheckedAt: new Date(),
            subtitleCheckFailed: false,
        })
        .where(eq(videosTable.id, id))
        .returning();

    if (checkedVideo) await notifyAvailableSubtitles(checkedVideo);
    return checkedVideo ?? null;
}

// Only videos whose answer is still open can bring news. Asking YouTube again
// about watched or archived videos or ones with English subtitles already found only spends
// requests: checking all 222 videos in a row got the Pi throttled (HTTP 429).
// Videos that are not Korean need no subtitles at all (ADR 0013).
export function needsSubtitleCheck(video: {
    status: string;
    englishSubtitles: boolean | null;
    title: string | null;
}): boolean {
    if (isSeen(video.status)) {
        return false;
    }
    if (video.englishSubtitles === true) {
        return false;
    }
    return needsSubtitles(video.title);
}

let isChecking = false;

// Exported for the tests; the app only starts it through startSubtitleChecker().
export async function checkAllVideos(): Promise<void> {
    if (isChecking) return;
    isChecking = true;

    try {
        const videos = await db
            .select({
                id: videosTable.id,
                status: videosTable.status,
                englishSubtitles: videosTable.englishSubtitles,
                title: videosTable.title,
            })
            .from(videosTable);

        let hasResult = false;
        for (const video of videos) {
            if (!needsSubtitleCheck(video)) continue;

            try {
                await checkVideo(video.id);
            } catch (error) {
                console.error(`Could not check video ${video.id}:`, error);
                // More requests would only prolong the throttling; the next check tries again (ADR 0054).
                if (error instanceof YouTubeRateLimitError) {
                    break;
                }
            }
            // A failed check is saved, too ("check not possible").
            hasResult = true;
        }

        if (hasResult) {
            broadcastChanged();
        }
    } catch (error) {
        console.error('Could not load videos for subtitle checks:', error);
    } finally {
        isChecking = false;
    }
}

// The check runs once a day before the user gets up, so a notification is
// waiting in the morning. It does not run at startup: deploys and restores
// would otherwise ask YouTube again, although the results are in the database.
const CHECK_HOUR = 6;

// Uses the server's local time; the Pi sets TZ=Europe/Berlin, otherwise this would be UTC.
export function millisecondsUntilNextCheck(now: Date): number {
    let nextCheck = set(now, { hours: CHECK_HOUR, minutes: 0, seconds: 0, milliseconds: 0 });
    if (!isAfter(nextCheck, now)) {
        // addDays keeps the hour of the day, also over a change of daylight saving time.
        nextCheck = addDays(nextCheck, 1);
    }
    return differenceInMilliseconds(nextCheck, now);
}

// A new timer for each day instead of setInterval(24 hours), so the check stays
// at 6:00 when daylight saving time starts or ends.
function scheduleNextCheck(): void {
    const timer = setTimeout(async () => {
        await checkAllVideos();
        scheduleNextCheck();
    }, millisecondsUntilNextCheck(new Date()));
    // The timer alone must not keep the process alive, e.g. in tests.
    timer.unref();
}

export function startSubtitleChecker(): void {
    scheduleNextCheck();
}
