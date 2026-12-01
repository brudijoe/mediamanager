import { isDateOnly } from './youtube.js';

export type SubcheckerVideoInfo = {
    title: string | null;
    channelName: string | null;
    englishSubtitles: boolean;
    publishedAt?: string | null;
};

export function getSubcheckerBaseUrl(): string {
    return process.env.SUBCHECKER_BASE_URL ?? 'http://192.168.0.9:5173';
}

export async function checkSubcheckerHealth(): Promise<boolean> {
    const baseUrl = getSubcheckerBaseUrl();
    const signal = AbortSignal.timeout(3_000);
    const [healthResponse, lookupResponse] = await Promise.all([
        fetch(new URL('/health', baseUrl), { signal }),
        fetch(new URL('/links/lookup', baseUrl), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: 'https://example.com/not-a-youtube-video' }),
            signal,
        }),
    ]);

    return healthResponse.ok && lookupResponse.status === 400;
}

function isSubcheckerVideoInfo(value: unknown): value is SubcheckerVideoInfo {
    if (!value || typeof value !== 'object') {
        return false;
    }

    return 'title' in value
        && (typeof value.title === 'string' || value.title === null)
        && 'channelName' in value
        && (typeof value.channelName === 'string' || value.channelName === null)
        && 'englishSubtitles' in value
        && typeof value.englishSubtitles === 'boolean'
        && (!('publishedAt' in value)
            || isDateOnly(value.publishedAt)
            || value.publishedAt === null);
}

export async function fetchSubcheckerVideoInfo(url: string): Promise<SubcheckerVideoInfo> {
    const endpoint = new URL('/links/lookup', getSubcheckerBaseUrl());
    const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
        signal: AbortSignal.timeout(12_000),
    });

    if (!response.ok) {
        throw new Error(`Subchecker lookup failed (${response.status}).`);
    }

    const result: unknown = await response.json();
    if (!isSubcheckerVideoInfo(result)) {
        throw new Error('Subchecker returned an invalid video lookup response.');
    }

    return result;
}
