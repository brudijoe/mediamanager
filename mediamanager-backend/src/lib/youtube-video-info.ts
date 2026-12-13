import { getYouTubeVideoId, isDateOnly } from './youtube.js';

const YOUTUBE_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

type YouTubePlayerResponse = {
    videoDetails?: {
        title?: string;
        author?: string;
        channelId?: string;
        lengthSeconds?: string;
    };
    microformat?: {
        playerMicroformatRenderer?: {
            publishDate?: string;
            uploadDate?: string;
        };
    };
    captions?: {
        playerCaptionsTracklistRenderer?: {
            captionTracks?: Array<{
                languageCode?: string;
                vssId?: string;
            }>;
        };
    };
};

export type YouTubeVideoInfo = {
    title: string | null;
    channelName: string | null;
    channelId: string | null;
    publishedAt: string | null;
    durationSeconds: number | null;
    englishSubtitles: boolean;
};

// YouTube answers with HTTP 429 when it throttles our IP address. The video
// itself is fine then, so callers must not treat it as a broken video.
export class YouTubeRateLimitError extends Error {}

export async function fetchYouTubeVideoInfo(url: string): Promise<YouTubeVideoInfo> {
    const videoId = getYouTubeVideoId(url);
    if (!videoId) {
        throw new Error('Missing YouTube video ID.');
    }

    const response = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=en`, {
        headers: { 'User-Agent': YOUTUBE_USER_AGENT },
        signal: AbortSignal.timeout(10_000),
    });
    const message = `Could not load the YouTube video (HTTP ${response.status}).`;
    if (response.status === 429) {
        throw new YouTubeRateLimitError(message);
    }
    if (!response.ok) {
        throw new Error(message);
    }

    const html = await response.text();
    const marker = 'ytInitialPlayerResponse = ';
    const markerIndex = html.indexOf(marker);
    if (markerIndex === -1) {
        throw new Error('YouTube video data was not found.');
    }

    const jsonStart = markerIndex + marker.length;
    const jsonEnd = html.indexOf('};', jsonStart);
    if (jsonEnd === -1) {
        throw new Error('YouTube player data was incomplete.');
    }

    const player = JSON.parse(html.slice(jsonStart, jsonEnd + 1)) as YouTubePlayerResponse;
    const rawPublishedAt = player.microformat?.playerMicroformatRenderer?.publishDate
        ?? player.microformat?.playerMicroformatRenderer?.uploadDate;
    const durationSeconds = Number(player.videoDetails?.lengthSeconds);
    const captionTracks = player.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
    return {
        title: player.videoDetails?.title?.trim() || null,
        channelName: player.videoDetails?.author?.trim() || null,
        channelId: player.videoDetails?.channelId?.trim() || null,
        publishedAt: isDateOnly(rawPublishedAt)
            ? rawPublishedAt
            : null,
        durationSeconds: Number.isSafeInteger(durationSeconds)
            && durationSeconds >= 0
            && durationSeconds <= 2_147_483_647
            ? durationSeconds
            : null,
        englishSubtitles: captionTracks.some((track) =>
            track.languageCode?.startsWith('en')
            && track.vssId
            && !track.vssId.startsWith('a.'),
        ),
    };
}
