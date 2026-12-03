import { getYouTubeVideoId, isDateOnly } from './youtube.js';

export type YouTubeDataApiVideoInfo = {
    title: string | null;
    channelName: string | null;
    channelId: string | null;
    publishedAt: string | null;
    durationSeconds: number | null;
};

export async function fetchYouTubeDataApiChannelName(url: string): Promise<string | null> {
    const apiKey = process.env.YOUTUBE_API_KEY?.trim();
    if (!apiKey) {
        return null;
    }

    const [first, second] = decodeURIComponent(new URL(url).pathname).split('/').filter(Boolean);
    const lookupKey = first?.startsWith('@')
        ? 'forHandle'
        : first === 'channel'
            ? 'id'
            : first === 'user'
                ? 'forUsername'
                : null;
    const lookupValue = first?.startsWith('@') ? first : second;
    if (!lookupKey || !lookupValue) {
        return null;
    }

    const endpoint = new URL('https://www.googleapis.com/youtube/v3/channels');
    endpoint.searchParams.set('part', 'snippet');
    endpoint.searchParams.set(lookupKey, lookupValue);
    endpoint.searchParams.set('key', apiKey);

    const response = await fetch(endpoint, {
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
        throw new Error(`YouTube Data API request failed (${response.status}).`);
    }

    const result: unknown = await response.json();
    if (!isRecord(result) || !Array.isArray(result.items)) {
        throw new Error('YouTube Data API returned an invalid response.');
    }
    const channel = result.items[0];
    const snippet = isRecord(channel) ? channel.snippet : null;
    return isRecord(snippet) && typeof snippet.title === 'string'
        ? snippet.title.trim() || null
        : null;
}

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
    endpoint.searchParams.set('part', 'snippet,contentDetails');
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
    const rawDuration = isRecord(video.contentDetails)
        ? video.contentDetails.duration
        : null;
    const durationMatch = typeof rawDuration === 'string'
        ? rawDuration.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/)
        : null;
    const durationSeconds = durationMatch && durationMatch.slice(1).some(Boolean)
        ? Number(durationMatch[1] ?? 0) * 3600
            + Number(durationMatch[2] ?? 0) * 60
            + Number(durationMatch[3] ?? 0)
        : null;

    const rawPublishedAt = typeof snippet.publishedAt === 'string'
        ? snippet.publishedAt.slice(0, 10)
        : null;

    return {
        title: typeof snippet.title === 'string' ? snippet.title.trim() || null : null,
        channelName: typeof snippet.channelTitle === 'string' ? snippet.channelTitle.trim() || null : null,
        channelId: typeof snippet.channelId === 'string' ? snippet.channelId.trim() || null : null,
        publishedAt: isDateOnly(rawPublishedAt) ? rawPublishedAt : null,
        durationSeconds: durationSeconds !== null
            && Number.isSafeInteger(durationSeconds)
            && durationSeconds <= 2_147_483_647
            ? durationSeconds
            : null,
    };
}
