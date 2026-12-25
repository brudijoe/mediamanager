import { FRAME_HEIGHT, FRAME_WIDTH, frameCrop, rangePosition, type Player, type TimelineRange } from "./ui/player";

// These sit in YouTube's page, outside the shadow root, so the colors are plain values:
// amber like --warning for scenes to send, dimmed white for saved highlights.
const markerColors = {
    scene: "oklch(0.828 0.189 84.429)",
    saved: "rgba(255, 255, 255, 0.6)",
};

const MARKERS_ID = "mediamanager-scene-markers";

function videoElement(): HTMLVideoElement | null {
    return document.querySelector<HTMLVideoElement>("video.html5-main-video");
}

/** Draws the ranges into YouTube's progress bar, above the red played part. */
function drawRanges(ranges: TimelineRange[]) {
    const bar = document.querySelector<HTMLElement>(".ytp-progress-bar");
    const duration = videoElement()?.duration ?? 0;
    if (!bar) {
        return;
    }

    let layer = document.getElementById(MARKERS_ID);
    if (!layer) {
        layer = document.createElement("div");
        layer.id = MARKERS_ID;
        Object.assign(layer.style, { position: "absolute", inset: "0", pointerEvents: "none", zIndex: "40" });
        bar.append(layer);
    }

    layer.replaceChildren(...ranges.flatMap((range) => {
        const position = rangePosition(range, duration);
        if (!position) {
            return [];
        }
        const marker = document.createElement("div");
        Object.assign(marker.style, {
            position: "absolute",
            top: "0",
            bottom: "0",
            left: `${position.left}%`,
            width: position.width === 0 ? "2px" : `${position.width}%`,
            background: range.saved ? markerColors.saved : markerColors.scene,
        });
        return [marker];
    }));
}

/**
 * The source of the video whose frame the browser refused to read (SecurityError).
 * YouTube keeps its video element for the next video, so the source tells them apart.
 */
let refusedSource: string | null = null;

/** The frame shown now as a WebP `data:` URL, or null when it cannot or should not be taken. */
function captureFrame(): string | null {
    const video = videoElement();
    // No decoded frame yet, e.g. right after a jump.
    if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.videoWidth === 0) {
        return null;
    }
    // While an ad plays, the frame would show the ad, not the scene.
    if (document.querySelector("#movie_player.ad-showing")) {
        return null;
    }
    // Protected videos (DRM) draw as a black picture.
    if (video.mediaKeys) {
        return null;
    }

    const canvas = document.createElement("canvas");
    canvas.width = FRAME_WIDTH;
    canvas.height = FRAME_HEIGHT;
    const context = canvas.getContext("2d");
    if (!context) {
        return null;
    }
    const crop = frameCrop(video.videoWidth, video.videoHeight);
    try {
        context.drawImage(video, crop.x, crop.y, crop.width, crop.height, 0, 0, FRAME_WIDTH, FRAME_HEIGHT);
        const frame = canvas.toDataURL("image/webp", 0.8);
        refusedSource = null;
        return frame;
    } catch {
        // A video from another origin cannot be read (SecurityError); the scene stays without a picture.
        refusedSource = video.currentSrc;
        return null;
    }
}

function framesBlocked(): boolean {
    const video = videoElement();
    if (!video) {
        return false;
    }
    if (video.mediaKeys) {
        return true;
    }
    return refusedSource !== null && refusedSource === video.currentSrc;
}

/** Stops watching for the end of the range that plays now, if one does. */
let stopWatchingEnd: (() => void) | null = null;

/**
 * Pauses the video at the end of a highlight or scene, so only that part
 * plays. Stops watching when the video pauses, or when the user jumped past
 * the end, so it does not pause the video somewhere else.
 */
function watchEnd(video: HTMLVideoElement, end: number) {
    function check() {
        // "timeupdate" comes about 4 times a second, so a jump shows as more than a second past the end.
        if (video.currentTime > end + 1) {
            stop();
            return;
        }
        if (video.currentTime >= end) {
            video.pause();
        }
    }
    function stop() {
        video.removeEventListener("timeupdate", check);
        video.removeEventListener("pause", stop);
        stopWatchingEnd = null;
    }
    video.addEventListener("timeupdate", check);
    video.addEventListener("pause", stop);
    stopWatchingEnd = stop;
}

export const youtubePlayer: Player = {
    currentTime() {
        return videoElement()?.currentTime ?? 0;
    },
    duration() {
        // NaN before the metadata has loaded, Infinity for a live stream.
        const duration = videoElement()?.duration ?? NaN;
        if (!Number.isFinite(duration) || duration <= 0) {
            return null;
        }
        return Math.floor(duration);
    },
    playRange(start, end) {
        const video = videoElement();
        if (!video) {
            return;
        }
        stopWatchingEnd?.();
        video.currentTime = start;
        // Chrome may refuse to play (no click on the page yet); the jump still happened.
        video.play().catch(() => {});
        if (end !== null) {
            watchEnd(video, end);
        }
    },
    resumeRange(end) {
        const video = videoElement();
        if (!video) {
            return;
        }
        stopWatchingEnd?.();
        // Never set currentTime here: even a jump to the same place makes the browser
        // decode again from the last keyframe, so the picture stutters (H.264 most).
        video.play().catch(() => {});
        if (end !== null) {
            watchEnd(video, end);
        }
    },
    play() {
        // Chrome may refuse to play (no click on the page yet).
        videoElement()?.play().catch(() => {});
    },
    pause() {
        videoElement()?.pause();
    },
    isPaused() {
        return videoElement()?.paused ?? true;
    },
    subscribe(listener) {
        // Media events do not bubble, but the document sees them while capturing,
        // also when YouTube swaps the video element.
        function onChange(event: Event) {
            if (event.target === videoElement()) {
                listener();
            }
        }
        // "timeupdate" and "seeked" let a highlight show where the video stands while it plays.
        const types = ["play", "pause", "timeupdate", "seeked"];
        for (const type of types) {
            document.addEventListener(type, onChange, true);
        }
        return () => {
            for (const type of types) {
                document.removeEventListener(type, onChange, true);
            }
        };
    },
    captureFrame,
    framesBlocked,
    showRanges(ranges) {
        drawRanges(ranges);
        // The length is unknown until the video's metadata has loaded.
        const video = videoElement();
        if (video && !(video.duration > 0)) {
            video.addEventListener("loadedmetadata", () => drawRanges(ranges), { once: true });
        }
    },
};

export function removeRanges() {
    document.getElementById(MARKERS_ID)?.remove();
}
