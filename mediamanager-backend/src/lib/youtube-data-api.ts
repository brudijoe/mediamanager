import { getYouTubeVideoId, isDateOnly } from './youtube.js';

export type YouTubeDataApiVideoInfo = {
    title: string | null;
    channelName: string | null;
    channelId: string | null;
    publishedAt: string | null;
    durationSeconds: number | null;
};

export type YouTubeDataApiChannelInfo = {
    name: string | null;
    thumbnailUrl: string | null;
};

export async function fetchYouTubeDataApiChannelInfo(url: string): Promise<YouTubeDataApiChannelInfo | null> {
    const channel = await fetchYouTubeDataApiChannel(url);
    const snippet = channel?.snippet;
    if (!isRecord(snippet)) {
        return null;
    }

    const name = typeof snippet.title === 'string' ? snippet.title.trim() || null : null;
    return { name, thumbnailUrl: pickChannelThumbnailUrl(snippet.thumbnails) };
}

// Channel avatars come as default (88px), medium (240px) and high (800px).
// Medium is sharp enough for the list and the channel page without the big file.
function pickChannelThumbnailUrl(thumbnails: unknown): string | null {
    if (!isRecord(thumbnails)) {
        return null;
    }
    for (const size of ['medium', 'high', 'default']) {
        const thumbnail = thumbnails[size];
        if (isRecord(thumbnail) && typeof thumbnail.url === 'string' && thumbnail.url.startsWith('https://')) {
            return thumbnail.url;
        }
    }
    return null;
}

// YouTube Music needs the channel ID (UC…), but artists are often saved with a
// handle URL (@triplescosmos). Channel URLs already contain the ID.
export async function fetchYouTubeDataApiChannelId(url: string): Promise<string | null> {
    const idFromUrl = new URL(url).pathname.match(/^\/channel\/(UC[\w-]+)/)?.[1];
    if (idFromUrl) {
        return idFromUrl;
    }

    const channel = await fetchYouTubeDataApiChannel(url);
    return typeof channel?.id === 'string' ? channel.id : null;
}

async function fetchYouTubeDataApiChannel(url: string): Promise<Record<string, unknown> | null> {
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
    return isRecord(channel) ? channel : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

// Auto-generated music tracks ("Provided to YouTube by …") contain a line like
// "Released on: 2026-06-01". YouTube Music itself only returns the year.
export function parseReleasedOnDate(description: string): string | null {
    const date = description.match(/^Released on: (\d{4}-\d{2}-\d{2})\s*$/m)?.[1] ?? null;
    return isDateOnly(date) ? date : null;
}

// Checks the tracks in album order, because some tracks (e.g. music videos)
// have no "Released on" line. One request covers up to 50 tracks.
export async function fetchYouTubeDataApiReleaseDate(videoIds: string[]): Promise<string | null> {
    const apiKey = process.env.YOUTUBE_API_KEY?.trim();
    if (!apiKey || videoIds.length === 0) {
        return null;
    }

    const firstVideoIds = videoIds.slice(0, 50);
    const endpoint = new URL('https://www.googleapis.com/youtube/v3/videos');
    endpoint.searchParams.set('part', 'snippet');
    endpoint.searchParams.set('id', firstVideoIds.join(','));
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

    // The API does not promise to keep the requested order.
    const descriptionsById = new Map<string, string>();
    for (const item of result.items) {
        if (isRecord(item) && typeof item.id === 'string' && isRecord(item.snippet)
            && typeof item.snippet.description === 'string') {
            descriptionsById.set(item.id, item.snippet.description);
        }
    }

    for (const videoId of firstVideoIds) {
        const releaseDate = parseReleasedOnDate(descriptionsById.get(videoId) ?? '');
        if (releaseDate) {
            return releaseDate;
        }
    }
    return null;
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
