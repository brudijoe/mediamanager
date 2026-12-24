import { z } from 'zod';
import { downloadAndStoreImage } from './images.js';
import { MAX_URL_LENGTH } from './validation.js';

// Shared by the channels of artists and of Entertainment.

// Turns the ways users paste a channel ("youtube.com/@name", ".../channel/UC…/videos")
// into one form. Anything that is not a channel page returns null.
function normalizeYouTubeChannelUrl(rawUrl: string): string | null {
    try {
        const url = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
        if (
            !['http:', 'https:'].includes(url.protocol) ||
            !['youtube.com', 'www.youtube.com'].includes(url.hostname.toLocaleLowerCase()) ||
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

        return `https://www.youtube.com${path}/videos`;
    } catch {
        return null;
    }
}

/** The channel link of a request body, in one form. */
export const youtubeChannelUrl = z.string().trim().max(MAX_URL_LENGTH)
    .transform(normalizeYouTubeChannelUrl)
    // Rejects the null that normalizeYouTubeChannelUrl returns for links that are no channel page.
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
