import { useState, type SubmitEvent } from "react";
import { cn } from "cn";
import { PendingLabel } from "@/components/common/pending-label";
import { playerControlClassName } from "@/components/common/player-control";
import { Plus, Pencil } from "lucide-react";
import type { VideoDto, VideoHighlightDto, HighlightInput } from "@/types/types";
import { Button } from "@/components/ui/button";
import { ChoiceChips } from "@/components/common/choice-chips";
import { KeywordChips } from "@/components/common/keyword-chips";
import { RatingChoice } from "@/components/common/rating-choice";
import {
    Dialog,
    DialogClose,
} from "@/components/ui/dialog";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet, FieldTitle } from "@/components/ui/field";
import { DescriptionTextarea } from "@/components/common/description-textarea";
import { WarningAlert } from "@/components/common/warning-alert";
import {
    formatYouTubeTimestamp,
    secondsToTimestampDigits,
    timestampDigitsToSeconds,
    timestampHourDigits,
} from "@/lib/youtube-timestamp";
import { TimestampDigitsInput } from "@/pages/timestamp-digits-input";
import { followMembersAndKeywords, highlightTitle, membersAndKeywordsTitle } from "./highlight-label";

type VideoHighlightDialogProps = {
    video: VideoDto;
    highlight?: VideoHighlightDto;
    isPending: boolean;
    error?: string;
    onSave: (
        videoId: number,
        highlightId: number | undefined,
        input: HighlightInput,
        onSuccess: () => void,
    ) => void;
    /** The edit icon sits on the highlight's picture: outlined on the player background, like the video's. */
    onThumbnail?: boolean;
}

/** The trigger's look: "Add" is the column's main button, "Edit" a small icon next to delete. */
function triggerLook(isEdit: boolean, onThumbnail: boolean) {
    if (!isEdit) {
        return { variant: "default", size: "sm", className: "w-full" } as const;
    }
    if (onThumbnail) {
        return { variant: "outline", size: "icon-sm", className: cn("text-muted-foreground", playerControlClassName) } as const;
    }
    return { variant: "ghost", size: "icon-sm", className: undefined } as const;
}

/** One entry per digit box; no saved time gives empty boxes. */
function toDigits(seconds: number | null | undefined, hourDigits: number): string[] {
    if (seconds === null || seconds === undefined) {
        return [];
    }
    return secondsToTimestampDigits(seconds, hourDigits).split("");
}

function isEmpty(digits: string[]) {
    return digits.every((digit) => digit === "");
}

/** Why the end cannot be saved, or "" when it is empty, still being typed, or fine. */
function endError(endSeconds: number | null, startSeconds: number | null, durationSeconds: number | null) {
    if (endSeconds === null) {
        return "";
    }
    if (startSeconds !== null && endSeconds <= startSeconds) {
        return "The end must be after the start.";
    }
    if (durationSeconds !== null && endSeconds > durationSeconds) {
        return `The video is only ${formatYouTubeTimestamp(durationSeconds)} long.`;
    }
    return "";
}

/**
 * Dialog for creating or editing a video highlight: a scene from start to end,
 * with members, an optional rating, keywords, and an optional description.
 */
export function VideoHighlightDialog({
    video,
    highlight,
    isPending,
    error,
    onSave,
    onThumbnail = false,
}: VideoHighlightDialogProps) {
    const [open, setOpen] = useState(false);
    const [description, setDescription] = useState(highlight?.description ?? "");
    // Hour boxes only for long videos; the saved times count too, in case the duration is unknown or wrong.
    const hourDigits = timestampHourDigits(Math.max(
        video.durationSeconds ?? 0,
        highlight?.positionSeconds ?? 0,
        highlight?.endSeconds ?? 0,
    ));
    const [startDigits, setStartDigits] = useState(toDigits(highlight?.positionSeconds, hourDigits));
    const [endDigits, setEndDigits] = useState(toDigits(highlight?.endSeconds, hourDigits));
    const [memberIds, setMemberIds] = useState(highlight?.members.map((member) => member.id) ?? []);
    const [keywords, setKeywords] = useState(highlight?.keywords ?? []);
    const [rating, setRating] = useState(highlight?.rating ?? null);
    const [validationError, setValidationError] = useState("");
    // Null while a box is still empty.
    const positionSeconds = timestampDigitsToSeconds(startDigits.join(""), hourDigits);
    const endSeconds = timestampDigitsToSeconds(endDigits.join(""), hourDigits);
    const endMessage = endError(endSeconds, positionSeconds, video.durationSeconds);
    // The end is optional, but a half typed one would be lost, so it must be complete or empty.
    const endComplete = isEmpty(endDigits) || endSeconds !== null;
    const canSave = positionSeconds !== null && endComplete && !endMessage;
    // Shows the name the highlight gets without a description, so the field can stay empty.
    const selectedMembers = video.members.filter((member) => memberIds.includes(member.id));
    const fallbackTitle = highlightTitle({ description: null, members: selectedMembers, keywords });

    /** Chosen members and keywords also fill the description, until the user types their own. */
    function changeChoice(nextMemberIds: number[], nextKeywords: string[]) {
        const nextMembers = video.members.filter((member) => nextMemberIds.includes(member.id));
        const previousTitle = membersAndKeywordsTitle(selectedMembers, keywords);
        const nextTitle = membersAndKeywordsTitle(nextMembers, nextKeywords);
        setDescription(followMembersAndKeywords(description, previousTitle, nextTitle));
        setMemberIds(nextMemberIds);
        setKeywords(nextKeywords);
    }

    function submit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (positionSeconds === null) {
            setValidationError("Enter the start of the scene.");
            return;
        }
        if (!endComplete || endMessage) {
            return;
        }

        onSave(video.id, highlight?.id, {
            description: description.trim() || null,
            positionSeconds,
            endSeconds,
            rating,
            memberIds,
            keywords,
        }, () => setOpen(false));
    }

    const idSuffix = `${video.id}-${highlight?.id ?? "new"}`;
    const title = highlight ? highlightTitle(highlight) : "";

    // The button names what happens, so it differs between adding and editing.
    const submitLabel = highlight ? "Save highlight" : "Add highlight";
    const pendingLabel = highlight ? "Saving…" : "Adding…";

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                setOpen(nextOpen);
                if (nextOpen) {
                    setDescription(highlight?.description ?? "");
                    setStartDigits(toDigits(highlight?.positionSeconds, hourDigits));
                    setEndDigits(toDigits(highlight?.endSeconds, hourDigits));
                    setMemberIds(highlight?.members.map((member) => member.id) ?? []);
                    setKeywords(highlight?.keywords ?? []);
                    setRating(highlight?.rating ?? null);
                    setValidationError("");
                }
            }}
        >
            <Button
                type="button"
                // "Add" sits at the end of the Highlights column like "Add link" in To-Watch; "Edit" is a small icon next to delete.
                {...triggerLook(highlight !== undefined, onThumbnail)}
                aria-label={highlight
                    ? `Edit highlight ${title}`
                    : `Add highlight to ${video.title || "video"}`}
                title={highlight ? "Edit highlight" : "Add highlight"}
                onClick={() => setOpen(true)}
            >
                {highlight
                    ? <Pencil aria-hidden="true" />
                    : <><Plus aria-hidden="true" /> Add highlight</>}
            </Button>
            <ScrollableDialogContent
                title={highlight ? "Edit highlight" : "Add highlight"}
                description={`Save a scene from ${video.title || "this video"}.`}
                onSubmit={submit}
                footer={
                    <>
                        <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                        <Button type="submit" disabled={isPending || !canSave}>
                            <PendingLabel pending={isPending} label={submitLabel} pendingLabel={pendingLabel} />
                        </Button>
                    </>
                }
            >
                {/* Start and end side by side while they fit: together they read as one scene. */}
                <div className="flex flex-wrap gap-x-6 gap-y-3">
                    {/* The boxes are named by their group, so the visible title is not read twice. */}
                    <Field className="w-auto gap-2">
                        <FieldTitle aria-hidden="true">Start (required)</FieldTitle>
                        <TimestampDigitsInput
                            label="Start"
                            digits={startDigits}
                            hourDigits={hourDigits}
                            maxSeconds={video.durationSeconds}
                            invalid={validationError !== ""}
                            compact
                            onChange={(digits) => {
                                setStartDigits(digits);
                                setValidationError("");
                            }}
                        />
                    </Field>
                    <Field className="w-auto gap-2">
                        <FieldTitle aria-hidden="true">End</FieldTitle>
                        <TimestampDigitsInput
                            label="End"
                            digits={endDigits}
                            hourDigits={hourDigits}
                            maxSeconds={video.durationSeconds}
                            invalid={Boolean(endMessage)}
                            compact
                            onChange={setEndDigits}
                        />
                    </Field>
                </div>
                <FieldError>{endMessage}</FieldError>
                <FieldSet className="gap-2">
                    <FieldLegend variant="label">Members</FieldLegend>
                    {video.members.length > 0 ? (
                        <ChoiceChips
                            kind="member"
                            options={video.members.map((member) => ({ value: member.id, label: member.name }))}
                            selected={memberIds}
                            onToggle={(memberId) => {
                                if (memberIds.includes(memberId)) {
                                    changeChoice(memberIds.filter((id) => id !== memberId), keywords);
                                } else {
                                    changeChoice([...memberIds, memberId], keywords);
                                }
                            }}
                        />
                    ) : (
                        <WarningAlert title="This video has no members yet.">
                            Add them in the video details first, then assign them to a highlight.
                        </WarningAlert>
                    )}
                </FieldSet>
                {/* Rating before keywords, like in the video dialog: keywords and description belong together. */}
                <FieldSet className="gap-2">
                    <FieldLegend variant="label">Rating</FieldLegend>
                    <RatingChoice
                        idPrefix={`highlight-rating-${idSuffix}`}
                        value={{ rating, skipped: false }}
                        onValueChange={(next) => setRating(next.rating)}
                        withSkip={false}
                    />
                </FieldSet>
                <FieldSet className="gap-2">
                    <FieldLegend variant="label">Keywords</FieldLegend>
                    <KeywordChips
                        selected={keywords}
                        onChange={(next) => changeChoice(memberIds, next)}
                    />
                </FieldSet>
                <Field>
                    <FieldLabel htmlFor={`highlight-description-${idSuffix}`}>
                        Description
                    </FieldLabel>
                    <DescriptionTextarea
                        id={`highlight-description-${idSuffix}`}
                        maxLength={5000}
                        placeholder={fallbackTitle}
                        value={description}
                        savedValue={highlight?.description?.trim() ?? ""}
                        onValueChange={(value) => {
                            setDescription(value);
                            setValidationError("");
                        }}
                        className="resize-y"
                    />
                </Field>
                <FieldError>{validationError || error}</FieldError>
            </ScrollableDialogContent>
        </Dialog>
    );
}
