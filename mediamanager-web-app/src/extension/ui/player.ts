/** A scene or saved highlight drawn on YouTube's timeline. */
export type TimelineRange = {
    start: number;
    /** Null while the scene's end is not marked yet. */
    end: number | null;
    /** Already a highlight in Mediamanager (drawn dimmer than the scenes still to send). */
    saved: boolean;
};

/** What the panel needs from YouTube's player; the tests pass a fake one. */
export type Player = {
    currentTime(): number;
    /** The video's length in whole seconds; null until it is known. */
    duration(): number | null;
    /** Jumps to the start and plays; pauses at the end, if there is one. */
    playRange(start: number, end: number | null): void;
    /**
     * Plays on from where the video is, without a jump; pauses at the end, if there is one.
     */
    resumeRange(end: number | null): void;
    /** Plays from where the video is. */
    play(): void;
    pause(): void;
    isPaused(): boolean;
    /** Calls the listener when the video starts, stops or moves on (also by a jump); returns the unsubscribe. */
    subscribe(listener: () => void): () => void;
    showRanges(ranges: TimelineRange[]): void;
    /**
     * The frame shown now as a 640×360 WebP `data:` URL, the highlight's picture
     * (ADR 0027); null when there is none to take (an ad, DRM, nothing loaded yet).
     */
    captureFrame(): string | null;
    /**
     * No frame of this video can ever be taken: it is protected (DRM) or the browser
     * refused to read it. An ad or a video still loading does not count (ADR 0028).
     */
    framesBlocked(): boolean;
};

/** Size of a highlight's picture: small enough for a list, about 25 KB as WebP. */
export const FRAME_WIDTH = 640;
export const FRAME_HEIGHT = 360;

/**
 * The part of a video that fills a 16:9 picture, cut in the middle like
 * `object-cover`: the sides of a wider video, top and bottom of a vertical one.
 */
export function frameCrop(videoWidth: number, videoHeight: number): { x: number; y: number; width: number; height: number } {
    const frameRatio = FRAME_WIDTH / FRAME_HEIGHT;
    if (videoWidth / videoHeight > frameRatio) {
        const width = videoHeight * frameRatio;
        return { x: (videoWidth - width) / 2, y: 0, width, height: videoHeight };
    }
    const height = videoWidth / frameRatio;
    return { x: 0, y: (videoHeight - height) / 2, width: videoWidth, height };
}

/** Position on the timeline in percent of the video's length. */
export function rangePosition(range: TimelineRange, duration: number): { left: number; width: number } | null {
    if (!(duration > 0) || range.start > duration) {
        return null;
    }
    const left = (range.start / duration) * 100;
    if (range.end === null) {
        return { left, width: 0 };
    }
    const end = Math.min(range.end, duration);
    return { left, width: ((end - range.start) / duration) * 100 };
}
