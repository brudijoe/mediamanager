import { startOfToday } from 'date-fns';
import { eq, isNull, lt, or } from 'drizzle-orm';
import { db } from '../db/index.js';
import { newVideosTable } from '../db/schema.js';
import { broadcastChanged } from './live-updates.js';
import { loadNewVideos } from './new-videos.js';
import { getYouTubeVideoUrl } from './youtube.js';
import { fetchYouTubeVideoInfo, YouTubeRateLimitError } from './youtube-video-info.js';

// Finds out whether a new video has English subtitles, like subtitleChecker.ts for the saved ones (ADR 0053).

type NewVideoRow = typeof newVideosTable.$inferSelect;

async function saveCheck(youtubeVideoId: string, result: Partial<NewVideoRow>): Promise<void> {
    await db.update(newVideosTable).set(result).where(eq(newVideosTable.youtubeVideoId, youtubeVideoId));
}

/** Asks YouTube about one video and saves the answer; throws when there is none. */
export async function checkNewVideo(video: Pick<NewVideoRow, 'youtubeVideoId' | 'durationSeconds'>): Promise<void> {
    const info = await fetchYouTubeVideoInfo(getYouTubeVideoUrl(video.youtubeVideoId));
    await saveCheck(video.youtubeVideoId, {
        englishSubtitles: info.englishSubtitles,
        // Only when it is still missing, e.g. after a premiere; before one YouTube says 0.
        durationSeconds: video.durationSeconds ?? (info.durationSeconds || null),
        subtitleCheckedAt: new Date(),
        subtitleCheckFailed: false,
    });
}

/** The page then says that the check was not possible; an earlier answer stays. */
export async function saveFailedCheck(youtubeVideoId: string): Promise<void> {
    await saveCheck(youtubeVideoId, { subtitleCheckFailed: true });
}

/**
 * The next video to ask YouTube about. Only one the user sees and whose answer is still open, and only
 * once a day: every video needs a request of its own, and too many got the Pi throttled (ADR 0010).
 */
async function findNextVideo(triedIds: Set<string>) {
    const [{ shown }, dueVideos] = await Promise.all([
        loadNewVideos(),
        db.select({ id: newVideosTable.youtubeVideoId })
            .from(newVideosTable)
            .where(or(isNull(newVideosTable.subtitleCheckedAt), lt(newVideosTable.subtitleCheckedAt, startOfToday()))),
    ]);
    const dueIds = new Set(dueVideos.map((video) => video.id));
    return shown.find((video) => video.subtitlesNeeded
        && video.englishSubtitles !== true
        && dueIds.has(video.youtubeVideoId)
        && !triedIds.has(video.youtubeVideoId));
}

async function checkOpenVideos(): Promise<void> {
    const triedIds = new Set<string>();
    let hasResult = false;

    // Looks for the next one each time, so videos found in the meantime (a second new subscription) are not left out.
    for (let video = await findNextVideo(triedIds); video; video = await findNextVideo(triedIds)) {
        const { youtubeVideoId } = video;
        triedIds.add(youtubeVideoId);
        try {
            await checkNewVideo(video);
        } catch (error) {
            // Not marked as checked, so the next check tries it again.
            console.error(`Could not check the subtitles of new video ${youtubeVideoId}:`, error);
            // Throttling says nothing about the video, so it is not marked as failed either.
            if (error instanceof YouTubeRateLimitError) {
                break;
            }
            await saveFailedCheck(youtubeVideoId);
        }
        hasResult = true;
    }

    if (hasResult) {
        broadcastChanged();
    }
}

let isChecking = false;

/** Never rejects, so it can run in the background. */
export async function checkNewVideoSubtitles(): Promise<void> {
    if (isChecking) {
        return;
    }
    isChecking = true;
    try {
        await checkOpenVideos();
    } catch (error) {
        console.error('Could not check the subtitles of the new videos:', error);
    } finally {
        isChecking = false;
    }
}
