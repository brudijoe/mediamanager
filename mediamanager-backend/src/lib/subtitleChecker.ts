import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../db/index.js';
import { linksTable } from '../db/schema.js';
import { sendNotification } from './notify.js';
import { hasEnglishSubtitlesInTitle } from './title-subtitles.js';
import { fetchYouTubeVideoInfo, YouTubeRateLimitError } from './youtube-video-info.js';

const notificationsInFlight = new Set<number>();

async function notifyAvailableSubtitles(link: typeof linksTable.$inferSelect): Promise<void> {
    // Subtitles named in the title were there from the start, so there is
    // nothing new to tell the user.
    if (hasEnglishSubtitlesInTitle(link.title)) {
        return;
    }

    if (
        link.englishSubtitles !== true
        || link.subtitleCheckFailed
        || link.subtitleNotifiedAt
        || notificationsInFlight.has(link.id)
    ) {
        return;
    }

    notificationsInFlight.add(link.id);
    try {
        try {
            await sendNotification({
                title: link.title ?? '',
                channelName: link.channelName,
                url: link.url,
            });
        } catch (error) {
            console.error(`Could not send subtitle notification for link ${link.id}:`, error);
            return;
        }

        try {
            await db
                .update(linksTable)
                .set({ subtitleNotifiedAt: new Date() })
                .where(and(
                    eq(linksTable.id, link.id),
                    isNull(linksTable.subtitleNotifiedAt),
                ))
                .returning();
        } catch (error) {
            console.error(`Could not record subtitle notification for link ${link.id}:`, error);
        }
    } catch (error) {
        console.error(`Could not process subtitle notification for link ${link.id}:`, error);
    } finally {
        notificationsInFlight.delete(link.id);
    }
}

export async function checkLink(id: number) {
    const [link] = await db
        .select()
        .from(linksTable)
        .where(eq(linksTable.id, id))
        .limit(1);

    if (!link) return null;

    let info: Awaited<ReturnType<typeof fetchYouTubeVideoInfo>>;
    try {
        info = await fetchYouTubeVideoInfo(link.url);
    } catch (error) {
        // Throttling says nothing about the video, so the link must not show
        // "check not possible"; the next check simply tries again.
        if (!(error instanceof YouTubeRateLimitError)) {
            await db
                .update(linksTable)
                .set({ subtitleCheckFailed: true })
                .where(eq(linksTable.id, id));
        }
        throw error;
    }

    const [checkedLink] = await db
        .update(linksTable)
        .set({
            title: info.title ?? link.title,
            channelName: info.channelName ?? link.channelName,
            englishSubtitles: info.englishSubtitles || hasEnglishSubtitlesInTitle(info.title ?? link.title),
            subtitleCheckedAt: new Date(),
            subtitleCheckFailed: false,
        })
        .where(eq(linksTable.id, id))
        .returning();

    if (checkedLink) await notifyAvailableSubtitles(checkedLink);
    return checkedLink ?? null;
}

// Only videos whose answer is still open can bring news. Asking YouTube again
// about watched videos or ones with English subtitles already found only spends
// requests: checking all 222 videos in a row got the Pi throttled (HTTP 429).
export function needsSubtitleCheck(link: { status: string; englishSubtitles: boolean | null }): boolean {
    if (link.status === 'watched') {
        return false;
    }
    if (link.englishSubtitles === true) {
        return false;
    }
    return true;
}

let isChecking = false;

async function checkAllLinks(): Promise<void> {
    if (isChecking) return;
    isChecking = true;

    try {
        const links = await db
            .select({
                id: linksTable.id,
                status: linksTable.status,
                englishSubtitles: linksTable.englishSubtitles,
            })
            .from(linksTable);

        for (const link of links) {
            if (!needsSubtitleCheck(link)) continue;

            try {
                await checkLink(link.id);
            } catch (error) {
                console.error(`Could not check link ${link.id}:`, error);
            }
        }
    } catch (error) {
        console.error('Could not load links for subtitle checks:', error);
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
    const nextCheck = new Date(now);
    nextCheck.setHours(CHECK_HOUR, 0, 0, 0);
    if (nextCheck <= now) {
        nextCheck.setDate(nextCheck.getDate() + 1);
    }
    return nextCheck.getTime() - now.getTime();
}

// A new timer for each day instead of setInterval(24 hours), so the check stays
// at 6:00 when daylight saving time starts or ends.
function scheduleNextCheck(): void {
    const timer = setTimeout(async () => {
        await checkAllLinks();
        scheduleNextCheck();
    }, millisecondsUntilNextCheck(new Date()));
    // The timer alone must not keep the process alive, e.g. in tests.
    timer.unref();
}

export function startSubtitleChecker(): void {
    scheduleNextCheck();
}
