import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

import { Progress } from "@/components/ui/progress";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";
import { cn } from "cn";

// Space between the time bubble and the thumbnail edge, so "00:00" and the end do not touch it.
const BUBBLE_EDGE_GAP_PX = 8;
// Like the arrow keys in YouTube's player.
const KEY_STEP_SECONDS = 5;

function clamp(value: number, min: number, max: number) {
    return Math.min(max, Math.max(min, value));
}

function trackOf(root: HTMLElement): HTMLElement {
    return root.querySelector("[data-slot=progress-track]") as HTMLElement;
}

type WatchTimelineProps = {
    positionSeconds: number;
    durationSeconds: number;
    /** Called with the clicked time, e.g. to open the video there on YouTube. */
    onSelect: (seconds: number) => void;
};

/**
 * Timeline like in YouTube's player: hovering shows the time under the mouse in a small
 * bubble above the bar, clicking picks that time. The keyboard moves the time with the arrow keys.
 */
export function WatchTimeline({ positionSeconds, durationSeconds, onSelect }: WatchTimelineProps) {
    // The time under the mouse (or chosen with the keyboard); null hides the bubble.
    const [previewSeconds, setPreviewSeconds] = useState<number | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const bubbleRef = useRef<HTMLSpanElement>(null);
    // A saved position can be later than the duration (e.g. typo), so keep the bar inside 0–100.
    const savedSeconds = clamp(positionSeconds, 0, durationSeconds);
    const percent = (savedSeconds / durationSeconds) * 100;
    const shownSeconds = previewSeconds ?? savedSeconds;

    function secondsAt(clientX: number): number {
        if (!rootRef.current) return savedSeconds;

        const track = trackOf(rootRef.current).getBoundingClientRect();
        const share = clamp((clientX - track.left) / track.width, 0, 1);
        return Math.round(share * durationSeconds);
    }

    // The bubble's width is only known after rendering, so it is placed here, before the browser paints.
    // It is centered above the time, but never closer than the gap to the thumbnail's edges.
    useLayoutEffect(() => {
        const root = rootRef.current;
        const bubble = bubbleRef.current;
        if (!root || !bubble || previewSeconds === null) return;

        const rootBox = root.getBoundingClientRect();
        const trackBox = trackOf(root).getBoundingClientRect();
        const center = trackBox.left - rootBox.left + (previewSeconds / durationSeconds) * trackBox.width;
        const halfWidth = bubble.offsetWidth / 2;
        const left = clamp(
            center,
            halfWidth + BUBBLE_EDGE_GAP_PX,
            rootBox.width - halfWidth - BUBBLE_EDGE_GAP_PX,
        );
        bubble.style.left = `${left}px`;
    }, [previewSeconds, durationSeconds]);

    function handleKeyDown(event: KeyboardEvent) {
        if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
            setPreviewSeconds(clamp(shownSeconds - KEY_STEP_SECONDS, 0, durationSeconds));
        } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
            setPreviewSeconds(clamp(shownSeconds + KEY_STEP_SECONDS, 0, durationSeconds));
        } else if (event.key === "Home") {
            setPreviewSeconds(0);
        } else if (event.key === "End") {
            setPreviewSeconds(durationSeconds);
        } else if (event.key === "Enter" || event.key === " ") {
            onSelect(shownSeconds);
        } else {
            return;
        }
        event.preventDefault();
    }

    return (
        <div
            ref={rootRef}
            role="slider"
            tabIndex={0}
            aria-label="Watch from"
            aria-valuemin={0}
            aria-valuemax={durationSeconds}
            aria-valuenow={shownSeconds}
            aria-valuetext={formatYouTubeTimestamp(shownSeconds)}
            data-slot="watch-timeline"
            // Its own hover area: the padding makes the thin bar easier to hit.
            className={cn(
                "pointer-events-auto relative cursor-pointer px-3 pt-2 pb-1 outline-none",
                // Grows upwards with a transform, so the bar's lower edge and the row below do not move.
                "[&_[data-slot=progress-track]]:origin-bottom [&_[data-slot=progress-track]]:transition-transform",
                "hover:[&_[data-slot=progress-track]]:scale-y-200 focus-visible:[&_[data-slot=progress-track]]:scale-y-200",
            )}
            onPointerMove={(event) => setPreviewSeconds(secondsAt(event.clientX))}
            onPointerLeave={() => setPreviewSeconds(null)}
            onFocus={(event) => {
                // A mouse click focuses too, but there the bubble already follows the mouse.
                if (event.currentTarget.matches(":focus-visible")) setPreviewSeconds(savedSeconds);
            }}
            onBlur={() => setPreviewSeconds(null)}
            onKeyDown={handleKeyDown}
            onClick={(event) => onSelect(secondsAt(event.clientX))}
        >
            {previewSeconds !== null && (
                <span
                    ref={bubbleRef}
                    aria-hidden="true"
                    data-testid="timeline-time"
                    className="pointer-events-none absolute bottom-full mb-1 -translate-x-1/2 rounded-md bg-popover px-2 py-1 text-xs font-medium text-popover-foreground tabular-nums shadow-sm"
                >
                    {formatYouTubeTimestamp(previewSeconds)}
                </span>
            )}
            <Progress
                value={percent}
                aria-label="Watch progress"
                // Progress does not forward classes to its track/indicator, so style them via data-slot.
                className={cn(
                    "gap-0 [&_[data-slot=progress-track]]:bg-foreground/30",
                    "[&_[data-slot=progress-indicator]]:rounded-full [&_[data-slot=progress-indicator]]:bg-youtube",
                )}
            />
        </div>
    );
}
