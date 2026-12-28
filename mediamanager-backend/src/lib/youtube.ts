import { dateOnly } from './validation.js';

// Parse common YouTube URL formats so checks and previews use the same video ID.
export function getYouTubeVideoId(link: string): string | null {
    try {
        const url = new URL(link);
        const hostname = url.hostname.replace(/^www\./, '');
        let videoId: string | null = null;

        if (hostname === 'youtu.be') {
            videoId = url.pathname.split('/').filter(Boolean)[0] ?? null;
        } else if (hostname === 'youtube.com' || hostname === 'm.youtube.com' || hostname === 'youtube-nocookie.com') {
            if (url.pathname === '/watch') {
                videoId = url.searchParams.get('v');
            } else {
                videoId = url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] ?? null;
            }
        }

        return videoId && /^[\w-]{11}$/.test(videoId) ? videoId : null;
    } catch {
        return null;
    }
}

export function getYouTubeTimestampSeconds(link: string): number | null {
    try {
        const url = new URL(link);
        const hashParameters = new URLSearchParams(url.hash.slice(1));
        const rawTimestamp = url.searchParams.get('t')
            ?? url.searchParams.get('start')
            ?? hashParameters.get('t');
        if (!rawTimestamp) return null;

        let seconds: number;
        if (/^\d+$/.test(rawTimestamp)) {
            seconds = Number(rawTimestamp);
        } else if (/^\d+s$/i.test(rawTimestamp)) {
            seconds = Number(rawTimestamp.slice(0, -1));
        } else {
            const parts = rawTimestamp.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
            if (!parts || !parts.slice(1).some(Boolean)) return null;
            seconds = Number(parts[1] ?? 0) * 3600
                + Number(parts[2] ?? 0) * 60
                + Number(parts[3] ?? 0);
        }

        return Number.isSafeInteger(seconds) && seconds <= 2_147_483_647
            ? seconds
            : null;
    } catch {
        return null;
    }
}

export function getYouTubeVideoUrl(videoId: string): string {
    return `https://www.youtube.com/watch?v=${videoId}`;
}

// Derive the thumbnail URL from the link instead of storing a duplicate value.
export function getYouTubeThumbnailUrl(link: string): string | null {
    const videoId = getYouTubeVideoId(link);
    return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null;
}

/** A calendar date like "2026-12-31", as the date columns store it. */
export function isDateOnly(value: unknown): value is string {
    return dateOnly.safeParse(value).success;
}
