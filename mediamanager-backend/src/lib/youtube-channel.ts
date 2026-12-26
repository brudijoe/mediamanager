import { z } from 'zod';
import { downloadAndStoreImage } from './images.js';
import { MAX_URL_LENGTH } from './validation.js';

// Shared by the channels of artists and of Entertainment.

const YOUTUBE_HOSTS = ['youtube.com', 'www.youtube.com'];
const YOUTUBE_MUSIC_HOST = 'music.youtube.com';

// "/@name" or "/channel/UC…" of a pasted link, without "/videos". Anything that is not a
// channel page on one of the hosts returns null.
function readChannelPath(rawUrl: string, hosts: string[]): string | null {
    try {
        const url = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
        if (
            !['http:', 'https:'].includes(url.protocol) ||
            !hosts.includes(url.hostname.toLocaleLowerCase()) ||
            url.username ||
            url.password ||
            url.port
        ) {
            return null;
        }

        const path = url.pathname.replace(/\/+$/, '').replace(/\/videos$/i, '');
        const decodedPath = decodeURIComponent(path);
        if (!/^\/(?:@[\p{L}\p{M}\p{N}._-]+|(?:channel|c|user)\/[\p{L}\p{M}\p{N}._-]+)$/iu.test(decodedPath)) {
            return null;
        }

        return path;
    } catch {
        return null;
    }
}

// Turns the ways users paste a channel ("youtube.com/@name", ".../channel/UC…/videos") into one form.
function normalizeYouTubeChannelUrl(rawUrl: string): string | null {
    const path = readChannelPath(rawUrl, YOUTUBE_HOSTS);
    if (!path) {
        return null;
    }
    return `https://www.youtube.com${path}/videos`;
}

/**
 * The same for an artist on YouTube Music (ADR 0043). YouTube Music also accepts the handle
 * and the ID of the video channel, so a YouTube link is fine, too; the old "/c/…" and "/user/…" links only exist on YouTube.
 */
function normalizeYouTubeMusicUrl(rawUrl: string): string | null {
    const path = readChannelPath(rawUrl, [...YOUTUBE_HOSTS, YOUTUBE_MUSIC_HOST]);
    if (!path || !/^\/(?:@|channel\/)/i.test(path)) {
        return null;
    }
    return `https://${YOUTUBE_MUSIC_HOST}${path}`;
}

/** The channel link of a request body, in one form. */
export const youtubeChannelUrl = z.string().trim().max(MAX_URL_LENGTH)
    .transform(normalizeYouTubeChannelUrl)
    // Rejects the null that normalizeYouTubeChannelUrl returns for links that are no channel page.
    .pipe(z.string());

/** The link of an artist on YouTube Music, in one form. */
export const youtubeMusicUrl = z.string().trim().max(MAX_URL_LENGTH)
    .transform(normalizeYouTubeMusicUrl)
    .pipe(z.string());

// The channel works without a picture, so a failed download is only logged.
export async function storeChannelImage(thumbnailUrl: string | null): Promise<string | null> {
    if (!thumbnailUrl) {
        return null;
    }
    try {
        return await downloadAndStoreImage('channels', thumbnailUrl);
    } catch (error) {
        console.error('Could not store the YouTube channel picture:', error);
        return null;
    }
}
