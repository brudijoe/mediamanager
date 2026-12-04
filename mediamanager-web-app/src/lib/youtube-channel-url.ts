export function displayYouTubeChannelUrl(url: string): string {
    try {
        return decodeURI(url);
    } catch (error) {
        if (!(error instanceof URIError)) throw error;
        return url;
    }
}
