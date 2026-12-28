/** A YouTube watch page as the backend reads it, with subtitles in these languages. */
export function watchPage(subtitleLanguages: string[], videoDetails: Record<string, string> = {}): Response {
    const captionTracks = subtitleLanguages.map((languageCode) => ({ languageCode, vssId: `.${languageCode}` }));
    return new Response(`ytInitialPlayerResponse = ${JSON.stringify({
        videoDetails,
        captions: { playerCaptionsTracklistRenderer: { captionTracks } },
    })};`);
}
