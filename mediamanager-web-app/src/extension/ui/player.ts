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
    /** Jumps to the start and plays; pauses at the end, if there is one. */
    playRange(start: number, end: number | null): void;
    /** Plays from where the video is. */
    play(): void;
    pause(): void;
    isPaused(): boolean;
    /** Calls the listener when the video starts, stops or moves on (also by a jump); returns the unsubscribe. */
    subscribe(listener: () => void): () => void;
    showRanges(ranges: TimelineRange[]): void;
};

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
