// Ids of the cards on the Videos and Music pages. "Show video" / "Show album" in the
// add dialogs move the focus there (the cards have tabIndex -1), which also scrolls
// the card into view.

export function videoCardElementId(videoId: number) {
    return `video-${videoId}`;
}

export function albumCardElementId(albumId: number) {
    return `album-${albumId}`;
}
