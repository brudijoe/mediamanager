/**
 * Turns YouTube's default thumbnail (`hqdefault.jpg`, 480px wide) into the
 * high resolution one (`maxresdefault.jpg`, 1280px wide).
 * Not every video has the large one, so callers should fall back to the original URL on error.
 */
export function getHighQualityThumbnailUrl(url: string) {
    return url.replace(/\/hqdefault\.jpg(?=([?#]|$))/, "/maxresdefault.jpg");
}
