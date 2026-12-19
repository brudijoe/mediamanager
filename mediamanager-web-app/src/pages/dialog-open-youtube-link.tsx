import { useRef, useState, type ReactNode } from "react";
import { PendingLabel } from "@/components/common/pending-label";
import { CirclePlay, Info } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    firstIncreasableDigitIndex,
    formatYouTubeTimestamp,
    secondsToTimestampDigits,
    timestampDigitsToSeconds,
    timestampHourDigits,
    youtubeUrlAtTimestamp,
} from "@/lib/youtube-timestamp";
import { getYouTubeTimestampSeconds, getYouTubeVideoId } from "@/lib/youtube-url";
import { TimestampDigitsInput } from "@/pages/timestamp-digits-input";

type TimestampInput = {
    positionSeconds: number | null;
    durationSeconds: number | null;
    isSaving: boolean;
    error: string | null;
    onSave: (positionSeconds: number, onSuccess: () => void) => void;
};

/** The video duration next to the input, with digits and colons as large as in the boxes. */
function DurationText({ seconds }: { seconds: number }) {
    const parts = formatYouTubeTimestamp(seconds).split(":");
    return (
        <span className="text-base text-muted-foreground" data-testid="timestamp-duration">
            <span className="text-lg">/ </span>
            {parts.map((part, index) => (
                <span key={index}>
                    {index > 0 && <span className="text-lg font-semibold">:</span>}
                    {part}
                </span>
            ))}
        </span>
    );
}

function hourDigitsFor(timestampInput: TimestampInput | undefined): number {
    // Also look at the saved position, so a position past an unknown or wrong duration still fits.
    const durationSeconds = timestampInput?.durationSeconds ?? 0;
    const positionSeconds = timestampInput?.positionSeconds ?? 0;
    return timestampHourDigits(Math.max(durationSeconds, positionSeconds));
}

function timestampErrorFor(digits: string, hourDigits: number, durationSeconds: number | null): string | null {
    // While digits are still missing there is nothing to complain about yet.
    if (digits.length < hourDigits + 4) return null;

    // Typing and pasting are corrected to a valid time, but a saved position can be
    // later than the duration (e.g. a wrong duration), so this can still happen.
    const seconds = timestampDigitsToSeconds(digits, hourDigits);
    if (seconds !== null && durationSeconds !== null && seconds > durationSeconds) {
        return `The timestamp must not be later than ${formatYouTubeTimestamp(durationSeconds)}.`;
    }

    return null;
}

type OpenDialogOptions = {
    url?: string;
    /** Replaces the dialog title, e.g. "Watch on YouTube?". */
    title?: string;
    /** Replaces the dialog description. */
    description?: string;
    /** Shows the time input, e.g. to resume a video or a highlight. */
    withTimestamp?: boolean;
    /** With `withTimestamp`: only save the position, without "Continue to YouTube". */
    savePositionOnly?: boolean;
};

type TimeFromLink = { seconds: number; error: null } | { seconds: null; error: string };

/**
 * Reads the resume time from a pasted YouTube link like `…watch?v=hnd_600CsKk&t=926s`.
 * The link must point to the same video, otherwise the time would belong to another video.
 */
function readTimeFromLink(
    timeLink: string,
    videoUrl: string,
    hourDigits: number,
    durationSeconds: number | null,
): TimeFromLink {
    const linkVideoId = getYouTubeVideoId(timeLink);
    if (linkVideoId === null) {
        return { seconds: null, error: "This is not a YouTube video link." };
    }
    if (linkVideoId !== getYouTubeVideoId(videoUrl)) {
        return { seconds: null, error: "The links do not match: this link belongs to a different video." };
    }

    const seconds = getYouTubeTimestampSeconds(timeLink);
    if (seconds === null) {
        return { seconds: null, error: "This link has no time, e.g. \"&t=926s\"." };
    }
    if (durationSeconds !== null && seconds > durationSeconds) {
        return {
            seconds: null,
            error: `The time in this link is later than the video (${formatYouTubeTimestamp(durationSeconds)}).`,
        };
    }
    // Without a known duration the boxes may have no hour digits, so an hour-long time would not fit.
    if (secondsToTimestampDigits(seconds, hourDigits).length > hourDigits + 4) {
        return { seconds: null, error: "The time in this link does not fit into the resume time." };
    }

    return { seconds, error: null };
}

export function DialogOpenYouTubeLink({
    url,
    children,
    timestampInput,
    dialogTitle,
    dialogDescription,
}: {
    url: string;
    children: (openDialog: (options?: OpenDialogOptions) => void) => ReactNode;
    dialogTitle?: string;
    dialogDescription?: string;
    timestampInput?: TimestampInput;
}) {
    const [open, setOpen] = useState(false);
    const [timestampMode, setTimestampMode] = useState(false);
    const [savePositionOnly, setSavePositionOnly] = useState(false);
    const [titleOverride, setTitleOverride] = useState<string | undefined>(undefined);
    const [descriptionOverride, setDescriptionOverride] = useState<string | undefined>(undefined);
    // One entry per digit box; an empty string is an empty box.
    const [timestampDigits, setTimestampDigits] = useState<string[]>([]);
    const timestamp = timestampDigits.join("");
    const [dialogUrl, setDialogUrl] = useState(url);
    const [timeLink, setTimeLink] = useState("");
    const [timeLinkError, setTimeLinkError] = useState<string | null>(null);
    const timestampBoxes = useRef<HTMLDivElement>(null);
    const activeTimestampInput = timestampMode ? timestampInput : undefined;
    const hourDigits = hourDigitsFor(timestampInput);
    const durationSeconds = activeTimestampInput?.durationSeconds ?? null;
    const timestampError = timestampErrorFor(timestamp, hourDigits, durationSeconds);
    let seconds: number | null = null;
    if (activeTimestampInput && timestampError === null) {
        seconds = timestampDigitsToSeconds(timestamp, hourDigits);
    }
    const savedPositionSeconds = activeTimestampInput?.positionSeconds ?? 0;
    const positionChanged = seconds !== null && seconds !== savedPositionSeconds;
    // Otherwise "Save position" is just disabled after pasting a link, which looks like a bug.
    const linkHasSavedPosition = timeLink.trim() !== ""
        && timeLinkError === null
        && seconds === savedPositionSeconds;
    let targetUrl: string | undefined = dialogUrl;
    let continueDisabled = false;
    if (activeTimestampInput) {
        targetUrl = seconds !== null ? youtubeUrlAtTimestamp(dialogUrl, seconds) : undefined;
        continueDisabled = seconds === null || activeTimestampInput.isSaving;
    }

    let title = titleOverride ?? dialogTitle ?? "Open this link on YouTube?";
    let description = descriptionOverride
        ?? dialogDescription
        ?? "You are about to leave this app and open this link on YouTube.";
    if (activeTimestampInput && savePositionOnly) {
        title = "Save watch position";
        description = "Enter the point where you stopped watching this video.";
    } else if (activeTimestampInput) {
        title = "Continue watching on YouTube?";
        description = "Enter the point where you want to resume this video.";
    }

    // Focus the first digit that can still go up: at 16:27 of 19:52 the "1" could only go
    // back in time, which is rare, so the "6" is focused instead.
    function initialTimestampBox(): HTMLElement | null {
        const boxes = timestampBoxes.current?.querySelectorAll("input");
        if (!boxes) return null;
        if (durationSeconds === null) return boxes[0];

        return boxes[firstIncreasableDigitIndex(timestamp, hourDigits, durationSeconds)];
    }

    function changeTimeLink(nextTimeLink: string) {
        setTimeLink(nextTimeLink);
        // An empty field is fine: the link is optional.
        if (nextTimeLink.trim() === "") {
            setTimeLinkError(null);
            return;
        }

        const result = readTimeFromLink(nextTimeLink, dialogUrl, hourDigits, durationSeconds);
        setTimeLinkError(result.error);
        if (result.seconds !== null) {
            setTimestampDigits(secondsToTimestampDigits(result.seconds, hourDigits).split(""));
        }
    }

    function savePosition() {
        if (activeTimestampInput && seconds !== null) {
            activeTimestampInput.onSave(seconds, () => setOpen(false));
        }
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                setOpen(nextOpen);
                if (!nextOpen) {
                    setTimestampDigits([]);
                    setTimestampMode(false);
                    setSavePositionOnly(false);
                    setTitleOverride(undefined);
                    setDescriptionOverride(undefined);
                    setTimeLink("");
                    setTimeLinkError(null);
                }
            }}
        >
            {children((options) => {
                const withTimestamp = options?.withTimestamp ?? false;
                setDialogUrl(options?.url ?? url);
                setTimestampMode(withTimestamp);
                setSavePositionOnly(options?.savePositionOnly ?? false);
                setTitleOverride(options?.title);
                setDescriptionOverride(options?.description);
                const initialPosition = timestampInput?.positionSeconds;
                setTimestampDigits(withTimestamp
                    ? secondsToTimestampDigits(initialPosition ?? 0, hourDigits).split("")
                    : []);
                setOpen(true);
            })}
            <DialogContent
                className={activeTimestampInput ? "sm:max-w-lg" : undefined}
                initialFocus={activeTimestampInput ? initialTimestampBox : undefined}
            >
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                {activeTimestampInput && (
                    <FieldGroup>
                        <Field>
                            <div ref={timestampBoxes} className="flex flex-wrap items-center gap-3">
                                <TimestampDigitsInput
                                    label="Resume time"
                                    digits={timestampDigits}
                                    hourDigits={hourDigits}
                                    maxSeconds={durationSeconds}
                                    invalid={timestampError !== null}
                                    onChange={setTimestampDigits}
                                />
                                {durationSeconds !== null && <DurationText seconds={durationSeconds} />}
                            </div>
                            {timestampError && <FieldError>{timestampError}</FieldError>}
                            {activeTimestampInput.error && (
                                <FieldError>{activeTimestampInput.error}</FieldError>
                            )}
                        </Field>
                        <Field data-invalid={timeLinkError !== null}>
                            <FieldLabel htmlFor="resume-time-link">YouTube link with time (optional)</FieldLabel>
                            <Input
                                id="resume-time-link"
                                type="url"
                                inputMode="url"
                                maxLength={2048}
                                placeholder="https://www.youtube.com/watch?v=…&t=926s"
                                value={timeLink}
                                aria-invalid={timeLinkError !== null}
                                onChange={(event) => changeTimeLink(event.target.value)}
                            />
                            {timeLinkError && <FieldError>{timeLinkError}</FieldError>}
                            {linkHasSavedPosition && (
                                <Alert role="note">
                                    <Info />
                                    <AlertTitle>This position is already saved.</AlertTitle>
                                </Alert>
                            )}
                        </Field>
                    </FieldGroup>
                )}
                <DialogFooter>
                    <DialogClose
                        render={
                            <Button type="button" variant="outline">
                                Cancel
                            </Button>
                        }
                    />
                    {activeTimestampInput && (
                        <Button
                            type="button"
                            // Without "Continue to YouTube" saving is the main action.
                            variant={savePositionOnly ? "default" : "outline"}
                            disabled={!positionChanged || activeTimestampInput.isSaving}
                            onClick={savePosition}
                        >
                            <PendingLabel pending={activeTimestampInput.isSaving} label="Save position" pendingLabel="Saving…" />
                        </Button>
                    )}
                    {!savePositionOnly && (
                        <a
                            className={buttonVariants()}
                            href={targetUrl}
                            // Without href an <a> is no link for screen readers, so name the role.
                            role={continueDisabled ? "link" : undefined}
                            target="_blank"
                            rel="noreferrer"
                            aria-disabled={continueDisabled}
                            tabIndex={continueDisabled ? -1 : undefined}
                            onClick={(event) => {
                                if (continueDisabled) {
                                    event.preventDefault();
                                    return;
                                }
                                // YouTube must open right in this click, or the browser blocks the new tab
                                // as a pop-up. So the link opens it, and a changed position is saved at the
                                // same time. The dialog closes after saving, or stays open to show an error.
                                if (positionChanged) {
                                    savePosition();
                                    return;
                                }
                                setOpen(false);
                            }}
                        >
                            {activeTimestampInput ? (
                                <>
                                    <CirclePlay aria-hidden="true" />
                                    Continue to YouTube
                                </>
                            ) : "Continue to YouTube"}
                        </a>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
