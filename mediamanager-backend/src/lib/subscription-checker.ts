import { addDays, differenceInMilliseconds, isAfter, set, subDays } from 'date-fns';
import { eq, isNull, lt, or } from 'drizzle-orm';
import { db } from '../db/index.js';
import { newVideosTable, subscriptionsTable } from '../db/schema.js';
import { broadcastChanged } from './live-updates.js';
import { checkNewVideoSubtitles } from './new-video-subtitles.js';
import { fetchNewestChannelVideos, fetchVideoDurations } from './youtube-data-api.js';

// Finds the new videos of the subscribed channels (ADR 0053).

const KEEP_DAYS = 30;

// Local time; the Pi sets TZ=Europe/Berlin. Nobody looks for new videos at night.
const CHECK_HOURS = [9, 12, 15, 18, 21];
// From here on a missed check waits until the next morning.
const LAST_HOUR_TO_CATCH_UP = 21;

function atHour(date: Date, hours: number): Date {
    return set(date, { hours, minutes: 0, seconds: 0, milliseconds: 0 });
}

/** Saves what is new or has changed; returns whether there was anything. */
async function saveNewVideos(youtubeChannelId: string): Promise<boolean> {
    const oldestDate = subDays(new Date(), KEEP_DAYS);
    const newestVideos = await fetchNewestChannelVideos(youtubeChannelId);
    const videos = newestVideos.filter((video) => isAfter(video.publishedAt, oldestDate));

    const savedVideos = await db
        .select()
        .from(newVideosTable)
        .where(eq(newVideosTable.youtubeChannelId, youtubeChannelId));
    const savedById = new Map(savedVideos.map((video) => [video.youtubeVideoId, video]));

    // The length does not change, so most checks need no second request.
    const idsWithoutDuration = videos
        .map((video) => video.youtubeVideoId)
        .filter((id) => !savedById.get(id)?.durationSeconds);
    const durations = await fetchVideoDurations(idsWithoutDuration);

    let hasChanged = false;
    for (const video of videos) {
        const saved = savedById.get(video.youtubeVideoId);
        const durationSeconds = saved?.durationSeconds ?? durations.get(video.youtubeVideoId) ?? null;
        if (saved && saved.title === video.title && saved.durationSeconds === durationSeconds) {
            continue;
        }
        await db
            .insert(newVideosTable)
            .values({ ...video, youtubeChannelId, durationSeconds })
            // dismissedAt is left out on purpose: a dismissed video stays dismissed.
            .onConflictDoUpdate({
                target: newVideosTable.youtubeVideoId,
                set: { title: video.title, durationSeconds },
            });
        hasChanged = true;
    }
    return hasChanged;
}

/** Looks for new videos of one channel; returns whether something changed. */
export async function checkSubscription(subscription: typeof subscriptionsTable.$inferSelect): Promise<boolean> {
    const { youtubeChannelId } = subscription;
    let hasChanged = false;
    let hasFailed = false;
    try {
        hasChanged = await saveNewVideos(youtubeChannelId);
    } catch (error) {
        hasFailed = true;
        console.error(`Could not check the subscription of channel ${youtubeChannelId}:`, error);
    }

    await db
        .update(subscriptionsTable)
        .set({ lastCheckedAt: new Date(), lastCheckFailed: hasFailed })
        .where(eq(subscriptionsTable.youtubeChannelId, youtubeChannelId));
    return hasChanged || hasFailed !== subscription.lastCheckFailed;
}

async function deleteOldVideos(): Promise<boolean> {
    const deletedVideos = await db
        .delete(newVideosTable)
        .where(lt(newVideosTable.publishedAt, subDays(new Date(), KEEP_DAYS)))
        .returning({ id: newVideosTable.youtubeVideoId });
    return deletedVideos.length > 0;
}

/** Checks every channel that was not checked since `dueSince`, one after the other. */
export async function checkSubscriptions(dueSince: Date): Promise<void> {
    try {
        let hasChanged = await deleteOldVideos();
        const subscriptions = await db
            .select()
            .from(subscriptionsTable)
            .where(or(isNull(subscriptionsTable.lastCheckedAt), lt(subscriptionsTable.lastCheckedAt, dueSince)));
        for (const subscription of subscriptions) {
            if (await checkSubscription(subscription)) {
                hasChanged = true;
            }
        }
        if (hasChanged) {
            broadcastChanged();
        }
        // Afterwards, so the videos do not wait for it: each one needs a request of its own.
        await checkNewVideoSubtitles();
    } catch (error) {
        console.error('Could not check the subscriptions:', error);
    }
}

export function millisecondsUntilNextSubscriptionCheck(now: Date): number {
    const checkTimesToday = CHECK_HOURS.map((hour) => atHour(now, hour));
    const nextCheckToday = checkTimesToday.find((checkTime) => isAfter(checkTime, now));
    // addDays keeps the hour of the day, also over a change of daylight saving time.
    const nextCheck = nextCheckToday ?? addDays(checkTimesToday[0], 1);
    return differenceInMilliseconds(nextCheck, now);
}

/**
 * Which check of today may have been missed, e.g. while the Pi was off. Null at night: a
 * deploy in the evening should not ask YouTube for videos nobody watches before the morning.
 */
export function findCheckToCatchUp(now: Date): Date | null {
    if (now.getHours() > LAST_HOUR_TO_CATCH_UP) {
        return null;
    }
    const pastHour = CHECK_HOURS.findLast((hour) => hour <= now.getHours());
    return pastHour === undefined ? null : atHour(now, pastHour);
}

function scheduleNextCheck(): void {
    const timer = setTimeout(async () => {
        await checkSubscriptions(new Date());
        scheduleNextCheck();
    }, millisecondsUntilNextSubscriptionCheck(new Date()));
    // The timer alone must not keep the process alive, e.g. in tests.
    timer.unref();
}

export function startSubscriptionChecker(): void {
    scheduleNextCheck();
    const missedCheck = findCheckToCatchUp(new Date());
    if (missedCheck) {
        void checkSubscriptions(missedCheck);
    }
}
