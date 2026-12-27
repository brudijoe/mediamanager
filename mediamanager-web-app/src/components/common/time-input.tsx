import { useState, type KeyboardEvent, type Ref } from "react";
import { cn } from "cn";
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
    /** The user emptied the field, for a time that may be missing. Left out, the last time comes back. */
    onClear?: () => void;
    /** Tells a form that the typed text is no time (or is one again), so it is not saved with the old one. */
    onInvalidChange?: (invalid: boolean) => void;
    /** Marks the field red for a reason only the form knows, e.g. an end before the start. */
    hasError?: boolean;
    required?: boolean;
    /** To move the focus here when the time is missing. */
    inputRef?: Ref<HTMLInputElement>;
    /** Height of the field, e.g. "h-7" where a thumb has to hit it. */
    className?: string;
};

// The two arrows belong together, but in square buttons they stand far apart. Narrower only with
// a mouse: a thumb needs the whole button.
const stepButtonClassName = "sm:w-5";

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
 * Used by the app's highlight dialog and the extension's overlay. A time like "09:25", followed by "one second earlier" and "one second later". A typed
 * time ("925", "9:25") is applied on Enter or when the field loses the focus; the arrow
 * keys move it by a second, like the buttons.
 */
export function TimeInput({
    label,
    seconds,
    durationSeconds,
    onChange,
    onClear,
    onInvalidChange,
    hasError = false,
    required = false,
    inputRef,
    className,
}: TimeInputProps) {
    const formatted = seconds === null ? "" : formatYouTubeTimestamp(seconds);
    // Null while the user is not typing, so a time set with a button shows up at once.
    const [draft, setDraft] = useState<string | null>(null);
    const [invalid, setInvalid] = useState(false);

    function changeInvalid(next: boolean) {
        setInvalid(next);
        onInvalidChange?.(next);
    }

    function commit() {
        if (draft === null) {
            return;
        }
        if (draft.trim() === "") {
            changeInvalid(false);
            setDraft(null);
            onClear?.();
            return;
        }
        const parsed = parseYouTubeTimestamp(draft);
        if (parsed === null) {
            changeInvalid(true);
            return;
        }
        changeInvalid(false);
        setDraft(null);
        onChange(withinVideo(parsed, durationSeconds));
    }

    function step(change: number) {
        if (seconds === null) {
            return;
        }
        changeInvalid(false);
        setDraft(null);
        onChange(withinVideo(seconds + change, durationSeconds));
    }

    function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.key === "Enter") {
            // Only applies the time; in a dialog, Enter would also save the form with the old one.
            event.preventDefault();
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
                ref={inputRef}
                className={cn("h-5 w-14 rounded-md px-1 py-0 text-center font-mono text-xs tabular-nums md:text-xs", className)}
                aria-label={label}
                value={draft ?? formatted}
                placeholder="--:--"
                inputMode="numeric"
                aria-required={required}
                aria-invalid={invalid || hasError}
                onChange={(event) => setDraft(event.target.value)}
                onBlur={commit}
                onKeyDown={handleKeyDown}
            />
            <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                className={stepButtonClassName}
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
                className={stepButtonClassName}
                aria-label={`${label} one second later`}
                disabled={noTime}
                onClick={() => step(1)}
            >
                <ChevronRight />
            </Button>
        </>
    );
}
