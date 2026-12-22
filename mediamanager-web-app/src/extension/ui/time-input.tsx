import { useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatYouTubeTimestamp, parseYouTubeTimestamp } from "@/lib/youtube-timestamp";

type TimeInputProps = {
    /** Only for screen readers: the field sits where the user expects start and end. */
    label: string;
    seconds: number | null;
    /** The video's length; a time never goes past it. Null while unknown. */
    durationSeconds: number | null;
    onChange: (seconds: number) => void;
};

/** Keeps a time inside the video: not before its start, not after its end. */
function withinVideo(seconds: number, durationSeconds: number | null): number {
    if (seconds < 0) {
        return 0;
    }
    if (durationSeconds !== null && seconds > durationSeconds) {
        return durationSeconds;
    }
    return seconds;
}

/**
 * A time like "09:25", followed by "one second earlier" and "one second later". A typed
 * time ("925", "9:25") is applied on Enter or when the field loses the focus; the arrow
 * keys move it by a second, like the buttons.
 */
export function TimeInput({ label, seconds, durationSeconds, onChange }: TimeInputProps) {
    const formatted = seconds === null ? "" : formatYouTubeTimestamp(seconds);
    // Null while the user is not typing, so a time set with a button shows up at once.
    const [draft, setDraft] = useState<string | null>(null);
    const [invalid, setInvalid] = useState(false);

    function commit() {
        if (draft === null) {
            return;
        }
        const parsed = parseYouTubeTimestamp(draft);
        if (parsed === null) {
            setInvalid(draft.trim() !== "");
            return;
        }
        setInvalid(false);
        setDraft(null);
        onChange(withinVideo(parsed, durationSeconds));
    }

    function step(change: number) {
        if (seconds === null) {
            return;
        }
        setInvalid(false);
        setDraft(null);
        onChange(withinVideo(seconds + change, durationSeconds));
    }

    function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.key === "Enter") {
            commit();
            return;
        }
        if (event.key === "ArrowUp") {
            event.preventDefault();
            step(1);
            return;
        }
        if (event.key === "ArrowDown") {
            event.preventDefault();
            step(-1);
        }
    }

    // A scene without an end has nothing to move yet.
    const noTime = seconds === null;
    return (
        <>
            {/* As low as the badge that shows where a playing highlight stands ("09:30 / 09:50"). */}
            <Input
                className="h-5 w-14 rounded-md px-1 py-0 text-center font-mono text-xs tabular-nums md:text-xs"
                aria-label={label}
                value={draft ?? formatted}
                placeholder="--:--"
                inputMode="numeric"
                aria-invalid={invalid}
                onChange={(event) => setDraft(event.target.value)}
                onBlur={commit}
                onKeyDown={handleKeyDown}
            />
            <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={`${label} one second earlier`}
                disabled={noTime}
                onClick={() => step(-1)}
            >
                <ChevronLeft />
            </Button>
            <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={`${label} one second later`}
                disabled={noTime}
                onClick={() => step(1)}
            >
                <ChevronRight />
            </Button>
        </>
    );
}
