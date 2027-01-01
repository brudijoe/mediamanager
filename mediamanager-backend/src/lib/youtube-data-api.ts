import { z } from 'zod';
import { getYouTubeVideoId, isDateOnly } from './youtube.js';

export type YouTubeDataApiVideoInfo = {
    title: string | null;
    channelName: string | null;
    channelId: string | null;
    publishedAt: string | null;
    durationSeconds: number | null;
};

export type YouTubeDataApiChannelInfo = {
    id: string | null;
    name: string | null;
    thumbnailUrl: string | null;
};

// The answers are checked with Zod. A field YouTube leaves out, sends empty or in another
// shape becomes null (`.catch`), so one odd field does not throw away the rest.
const optionalText = z.string().trim().transform((value) => value || null).catch(null);

const itemsResponse = z.object({ items: z.array(z.unknown()) });

const channelSchema = z.object({
    id: optionalText,
    snippet: z.object({
        title: optionalText,
        thumbnails: z.record(z.string(), z.unknown()).catch({}),
    }).nullable().catch(null),
});

const httpsThumbnail = z.object({ url: z.string().startsWith('https://') });

const descriptionItem = z.object({
    id: z.string(),
    snippet: z.object({ description: z.string() }),
});

// Only the date part: "2026-06-01T09:00:00Z" → "2026-06-01".
const publishedDate = z.string().transform((value) => value.slice(0, 10)).pipe(z.iso.date()).nullable().catch(null);

const videoSchema = z.object({
    snippet: z.object({
        title: optionalText,
        channelTitle: optionalText,
        channelId: optionalText,
        publishedAt: publishedDate,
    }),
    contentDetails: z.object({ duration: z.string() }).nullable().catch(null),
});

// Upper bound of the PostgreSQL integer column.
const storableSeconds = z.int().min(0).max(2_147_483_647);

// A deleted or private video is still listed, but without its date.
const channelVideoItem = z.object({
    snippet: z.object({ title: z.string() }),
    contentDetails: z.object({ videoId: z.string(), videoPublishedAt: z.iso.datetime() }),
});

const durationItem = z.object({
    id: z.string(),
    contentDetails: z.object({ duration: z.string() }),
});

/** Read on every call, not once at the start, so the tests can change it. */
function readApiKey(): string | undefined {
    return process.env.YOUTUBE_API_KEY?.trim();
}

/** Loads an endpoint of the YouTube Data API and returns its `items`. */
async function fetchItems(endpoint: URL): Promise<unknown[]> {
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

    const result = itemsResponse.safeParse(await response.json());
    if (!result.success) {
        throw new Error('YouTube Data API returned an invalid response.');
    }
    return result.data.items;
}

function apiEndpoint(resource: 'channels' | 'playlistItems' | 'videos', apiKey: string, parameters: Record<string, string>): URL {
    const endpoint = new URL(`https://www.googleapis.com/youtube/v3/${resource}`);
    for (const [name, value] of Object.entries(parameters)) {
        endpoint.searchParams.set(name, value);
    }
    endpoint.searchParams.set('key', apiKey);
    return endpoint;
}

export async function fetchYouTubeDataApiChannelInfo(url: string): Promise<YouTubeDataApiChannelInfo | null> {
    const channel = await fetchYouTubeDataApiChannel(url);
    if (!channel?.snippet) {
        return null;
    }
    const { title, thumbnails } = channel.snippet;
    return { id: channel.id, name: title, thumbnailUrl: pickChannelThumbnailUrl(thumbnails) };
}

// Channel avatars come as default (88px), medium (240px) and high (800px).
// Medium is sharp enough for the list and the channel page without the big file.
function pickChannelThumbnailUrl(thumbnails: Record<string, unknown>): string | null {
    for (const size of ['medium', 'high', 'default']) {
        const thumbnail = httpsThumbnail.safeParse(thumbnails[size]);
        if (thumbnail.success) {
            return thumbnail.data.url;
        }
    }
    return null;
}

/** The channel ID (UC…) of a link like ".../channel/UC…/videos"; null for a handle. */
export function channelIdFromUrl(url: string): string | null {
    return new URL(url).pathname.match(/^\/channel\/(UC[\w-]+)/)?.[1] ?? null;
}

// YouTube Music needs the channel ID (UC…), but artists are often saved with a
// handle URL (@triplescosmos). Channel URLs already contain the ID.
export async function fetchYouTubeDataApiChannelId(url: string): Promise<string | null> {
    const idFromUrl = channelIdFromUrl(url);
    if (idFromUrl) {
        return idFromUrl;
    }

    const channel = await fetchYouTubeDataApiChannel(url);
    return channel?.id ?? null;
}

/** Which lookup a channel URL needs: a handle (@name), a channel ID or an old user name. */
function channelLookup(url: string): { key: string; value: string } | null {
    const [first, second] = decodeURIComponent(new URL(url).pathname).split('/').filter(Boolean);
    if (first?.startsWith('@')) {
        return { key: 'forHandle', value: first };
    }
    if (!second) {
        return null;
    }
    if (first === 'channel') {
        return { key: 'id', value: second };
    }
    if (first === 'user') {
        return { key: 'forUsername', value: second };
    }
    return null;
}

async function fetchYouTubeDataApiChannel(url: string): Promise<z.infer<typeof channelSchema> | null> {
    const apiKey = readApiKey();
    if (!apiKey) {
        return null;
    }

    const lookup = channelLookup(url);
    if (!lookup) {
        return null;
    }

    const items = await fetchItems(apiEndpoint('channels', apiKey, { part: 'snippet', [lookup.key]: lookup.value }));
    const channel = channelSchema.safeParse(items[0]);
    return channel.success ? channel.data : null;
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
    const apiKey = readApiKey();
    if (!apiKey || videoIds.length === 0) {
        return null;
    }

    const firstVideoIds = videoIds.slice(0, 50);
    const items = await fetchItems(apiEndpoint('videos', apiKey, { part: 'snippet', id: firstVideoIds.join(',') }));

    // The API does not promise to keep the requested order.
    const descriptionsById = new Map<string, string>();
    for (const item of items) {
        const parsed = descriptionItem.safeParse(item);
        if (parsed.success) {
            descriptionsById.set(parsed.data.id, parsed.data.snippet.description);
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

/** An ISO 8601 duration like "PT1H2M3S" in seconds; null for anything else. */
function parseDurationSeconds(duration: string | undefined): number | null {
    const match = duration?.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
    if (!match || !match.slice(1).some(Boolean)) {
        return null;
    }
    const seconds = Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
    const storable = storableSeconds.safeParse(seconds);
    return storable.success ? storable.data : null;
}

export async function fetchYouTubeDataApiVideoInfo(url: string): Promise<YouTubeDataApiVideoInfo | null> {
    const apiKey = readApiKey();
    if (!apiKey) {
        return null;
    }

    const videoId = getYouTubeVideoId(url);
    if (!videoId) {
        throw new Error('Missing YouTube video ID.');
    }

    const items = await fetchItems(apiEndpoint('videos', apiKey, { part: 'snippet,contentDetails', id: videoId }));
    if (items.length === 0) {
        return null;
    }

    const video = videoSchema.safeParse(items[0]);
    if (!video.success) {
        throw new Error('YouTube Data API returned an invalid video item.');
    }

    const { snippet, contentDetails } = video.data;
    return {
        title: snippet.title,
        channelName: snippet.channelTitle,
        channelId: snippet.channelId,
        publishedAt: snippet.publishedAt,
        durationSeconds: parseDurationSeconds(contentDetails?.duration),
    };
}

export type ChannelVideo = {
    youtubeVideoId: string;
    title: string;
    publishedAt: Date;
};

function requireApiKey(): string {
    const apiKey = readApiKey();
    if (!apiKey) {
        throw new Error('YOUTUBE_API_KEY is not set.');
    }
    return apiKey;
}

/** The newest 50 videos of a channel (UC…), without its Shorts. */
export async function fetchNewestChannelVideos(youtubeChannelId: string): Promise<ChannelVideo[]> {
    // YouTube keeps this playlist for every channel, but does not document it (ADR 0053).
    // The documented one, "UU…", also contains the Shorts, which push the videos out.
    const playlistId = youtubeChannelId.replace(/^UC/, 'UULF');
    const items = await fetchItems(apiEndpoint('playlistItems', requireApiKey(), {
        part: 'snippet,contentDetails',
        playlistId,
        maxResults: '50',
    }));

    const videos: ChannelVideo[] = [];
    for (const item of items) {
        const parsed = channelVideoItem.safeParse(item);
        if (parsed.success) {
            const { snippet, contentDetails } = parsed.data;
            videos.push({
                youtubeVideoId: contentDetails.videoId,
                title: snippet.title,
                publishedAt: new Date(contentDetails.videoPublishedAt),
            });
        }
    }
    return videos;
}

/**
 * The lengths of up to 50 videos in seconds, by video id. A video without a length yet
 * (a premiere or a running live stream) is left out.
 */
export async function fetchVideoDurations(youtubeVideoIds: string[]): Promise<Map<string, number>> {
    const durations = new Map<string, number>();
    if (youtubeVideoIds.length === 0) {
        return durations;
    }

    const items = await fetchItems(apiEndpoint('videos', requireApiKey(), {
        part: 'contentDetails',
        id: youtubeVideoIds.join(','),
    }));
    for (const item of items) {
        const parsed = durationItem.safeParse(item);
        if (!parsed.success) {
            continue;
        }
        const seconds = parseDurationSeconds(parsed.data.contentDetails.duration);
        // A premiere is sent as "P0D" or "PT0S".
        if (seconds) {
            durations.set(parsed.data.id, seconds);
        }
    }
    return durations;
}
