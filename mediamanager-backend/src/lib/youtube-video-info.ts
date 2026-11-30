import { getYouTubeVideoId } from './youtube.js';

type YouTubePlayerResponse = {
    videoDetails?: {
        title?: string;
        author?: string;
    };
};

export type YouTubeVideoInfo = {
    title: string | null;
    channelName: string | null;
};

export async function fetchYouTubeVideoInfo(url: string): Promise<YouTubeVideoInfo> {
    const videoId = getYouTubeVideoId(url);
    if (!videoId) {
        throw new Error('Missing YouTube video ID.');
    }

    const response = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=en`, {
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
        throw new Error('Could not load the YouTube video.');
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
    return {
        title: player.videoDetails?.title?.trim() || null,
        channelName: player.videoDetails?.author?.trim() || null,
    };
}
