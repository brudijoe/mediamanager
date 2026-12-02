import { useState, type ReactNode } from "react";
import { CirclePlay } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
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
    formatYouTubeTimestamp,
    parseYouTubeTimestamp,
    youtubeUrlAtTimestamp,
} from "@/lib/youtube-timestamp";

export function DialogOpenYouTubeLink({
    url,
    children,
    timestampInput,
    dialogTitle,
    dialogDescription,
}: {
    url: string;
    children: (openDialog: (options?: { url?: string; withTimestamp?: boolean }) => void) => ReactNode;
    dialogTitle?: string;
    dialogDescription?: string;
    timestampInput?: {
        positionSeconds: number | null;
        isSaving: boolean;
        error: string | null;
        onSave: (positionSeconds: number, onSuccess: () => void) => void;
    };
}) {
    const [open, setOpen] = useState(false);
    const [timestampMode, setTimestampMode] = useState(false);
    const [timestamp, setTimestamp] = useState("");
    const [dialogUrl, setDialogUrl] = useState(url);
    const activeTimestampInput = timestampMode ? timestampInput : undefined;
    const seconds = activeTimestampInput ? parseYouTubeTimestamp(timestamp) : null;
    const savedPositionSeconds = activeTimestampInput?.positionSeconds ?? 0;
    const positionIsSaved = activeTimestampInput !== undefined
        && seconds !== null
        && seconds === savedPositionSeconds;
    let targetUrl: string | undefined = dialogUrl;
    if (activeTimestampInput) {
        targetUrl = positionIsSaved && seconds !== null
            ? youtubeUrlAtTimestamp(dialogUrl, seconds)
            : undefined;
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                setOpen(nextOpen);
                if (!nextOpen) {
                    setTimestamp("");
                    setTimestampMode(false);
                }
            }}
        >
            {children((options) => {
                const withTimestamp = options?.withTimestamp ?? false;
                setDialogUrl(options?.url ?? url);
                setTimestampMode(withTimestamp);
                const initialPosition = timestampInput?.positionSeconds;
                setTimestamp(withTimestamp
                    ? formatYouTubeTimestamp(initialPosition ?? 0)
                    : "");
                setOpen(true);
            })}
            <DialogContent className={activeTimestampInput ? "sm:max-w-lg" : undefined}>
                <DialogHeader>
                    <DialogTitle>
                        {activeTimestampInput
                            ? "Continue watching on YouTube?"
                            : dialogTitle ?? "Open this link on YouTube?"}
                    </DialogTitle>
                    <DialogDescription>
                        {activeTimestampInput
                            ? "Enter and save the point where you want to resume this video."
                            : dialogDescription ?? "You are about to leave Subchecker and open this link on YouTube."}
                    </DialogDescription>
                </DialogHeader>
                {activeTimestampInput && (
                    <Field>
                        <FieldLabel htmlFor="youtube-timestamp">Timestamp</FieldLabel>
                        <Input
                            id="youtube-timestamp"
                            inputMode="numeric"
                            autoComplete="off"
                            placeholder="38:03 or 1:02:05"
                            value={timestamp}
                            aria-invalid={timestamp.length > 0 && seconds === null}
                            onChange={(event) => setTimestamp(event.target.value)}
                        />
                        {timestamp.length > 0 && seconds === null && (
                            <FieldError>Enter minutes:seconds or hours:minutes:seconds (seconds must be under 60).</FieldError>
                        )}
                        {activeTimestampInput.error && (
                            <FieldError>{activeTimestampInput.error}</FieldError>
                        )}
                        {seconds !== null && !positionIsSaved && (
                            <p className="text-sm text-muted-foreground">Save this position before continuing.</p>
                        )}
                    </Field>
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
                            disabled={seconds === null
                                || positionIsSaved
                                || activeTimestampInput.isSaving}
                            onClick={() => {
                                if (seconds !== null) {
                                    activeTimestampInput.onSave(seconds, () => setOpen(false));
                                }
                            }}
                        >
                            {activeTimestampInput.isSaving ? "Saving…" : "Save position"}
                        </Button>
                    )}
                    <a
                        className={buttonVariants()}
                        href={targetUrl}
                        role={activeTimestampInput && !positionIsSaved ? "link" : undefined}
                        target="_blank"
                        rel="noreferrer"
                        aria-disabled={activeTimestampInput !== undefined && !positionIsSaved}
                        tabIndex={activeTimestampInput !== undefined && !positionIsSaved ? -1 : undefined}
                        onClick={(event) => {
                            if (activeTimestampInput && !positionIsSaved) {
                                event.preventDefault();
                                return;
                            }
                            setOpen(false);
                        }}
                    >
                        {activeTimestampInput ? (
                            <>
                                <CirclePlay className="size-4" />
                                Continue to YouTube
                            </>
                        ) : "Continue to YouTube"}
                    </a>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
