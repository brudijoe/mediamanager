import { getYouTubeVideoId, isDateOnly } from './youtube.js';

export type YouTubeDataApiVideoInfo = {
    title: string | null;
    channelName: string | null;
    publishedAt: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

export async function fetchYouTubeDataApiVideoInfo(url: string): Promise<YouTubeDataApiVideoInfo | null> {
    const apiKey = process.env.YOUTUBE_API_KEY?.trim();
    if (!apiKey) {
        return null;
    }

    const videoId = getYouTubeVideoId(url);
    if (!videoId) {
        throw new Error('Missing YouTube video ID.');
    }

    const endpoint = new URL('https://www.googleapis.com/youtube/v3/videos');
    endpoint.searchParams.set('part', 'snippet');
    endpoint.searchParams.set('id', videoId);
    endpoint.searchParams.set('key', apiKey);

    let response: Response;
    try {
        response = await fetch(endpoint, {
            signal: AbortSignal.timeout(10_000),
        });
    } catch {
        throw new Error('YouTube Data API request failed.');
    }
    if (!response.ok) {
        throw new Error(`YouTube Data API request failed (${response.status}).`);
    }

    const result: unknown = await response.json();
    if (!isRecord(result) || !Array.isArray(result.items)) {
        throw new Error('YouTube Data API returned an invalid response.');
    }
    if (result.items.length === 0) {
        return null;
    }

    const video = result.items[0];
    if (!isRecord(video) || !isRecord(video.snippet)) {
        throw new Error('YouTube Data API returned an invalid video item.');
    }

    const snippet = video.snippet;
    const rawPublishedAt = typeof snippet.publishedAt === 'string'
        ? snippet.publishedAt.slice(0, 10)
        : null;

    return {
        title: typeof snippet.title === 'string' ? snippet.title.trim() || null : null,
        channelName: typeof snippet.channelTitle === 'string' ? snippet.channelTitle.trim() || null : null,
        publishedAt: isDateOnly(rawPublishedAt) ? rawPublishedAt : null,
    };
}
