/** The channel's page on YouTube, from the id its videos carry ("UC…"). */
export function youtubeChannelUrl(channelId: string): string {
    return `https://www.youtube.com/channel/${encodeURIComponent(channelId)}`;
}

/** A link to YouTube Music, e.g. "https://music.youtube.com/@effi3e", also while it is still being typed. */
export function isYouTubeMusicUrl(url: string): boolean {
    return /^(https?:\/\/)?music\.youtube\.com\//i.test(url.trim());
}

export function displayYouTubeChannelUrl(url: string): string {
    try {
        return decodeURI(url);
    } catch (error) {
        if (!(error instanceof URIError)) throw error;
        return url;
    }
}
