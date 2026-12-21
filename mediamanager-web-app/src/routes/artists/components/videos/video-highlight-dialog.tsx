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
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { DescriptionTextarea } from "@/components/common/description-textarea";
import { WarningAlert } from "@/components/common/warning-alert";
import { formatYouTubeTimestamp, parseYouTubeTimestamp } from "@/lib/youtube-timestamp";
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

function formatOptionalTimestamp(seconds: number | null | undefined) {
    if (seconds === null || seconds === undefined) {
        return "";
    }
    return formatYouTubeTimestamp(seconds);
}

/** Why the end cannot be saved, or "" when it is empty or fine. */
function endError(endInput: string, startSeconds: number | null, endSeconds: number | null, durationSeconds: number | null) {
    if (!endInput.trim()) {
        return "";
    }
    if (endSeconds === null) {
        return "Enter minutes:seconds or hours:minutes:seconds.";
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
    const [timestamp, setTimestamp] = useState(formatOptionalTimestamp(highlight?.positionSeconds));
    const [endTimestamp, setEndTimestamp] = useState(formatOptionalTimestamp(highlight?.endSeconds));
    const [memberIds, setMemberIds] = useState(highlight?.members.map((member) => member.id) ?? []);
    const [keywords, setKeywords] = useState(highlight?.keywords ?? []);
    const [rating, setRating] = useState(highlight?.rating ?? null);
    const [validationError, setValidationError] = useState("");
    const positionSeconds = parseYouTubeTimestamp(timestamp);
    const endSeconds = parseYouTubeTimestamp(endTimestamp);
    const endMessage = endError(endTimestamp, positionSeconds, endSeconds, video.durationSeconds);
    const canSave = positionSeconds !== null && !endMessage;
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
            setValidationError("Enter a valid start such as 09:25.");
            return;
        }
        if (endMessage) {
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
                    setTimestamp(formatOptionalTimestamp(highlight?.positionSeconds));
                    setEndTimestamp(formatOptionalTimestamp(highlight?.endSeconds));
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
                {/* Start and end side by side: both are short, and together they read as one scene. */}
                <div className="grid grid-cols-2 gap-3">
                    <Field>
                        <FieldLabel htmlFor={`highlight-start-${idSuffix}`}>
                            Start (required)
                        </FieldLabel>
                        <Input
                            id={`highlight-start-${idSuffix}`}
                            inputMode="numeric"
                            placeholder="09:25"
                            required
                            value={timestamp}
                            aria-invalid={timestamp.length > 0 && positionSeconds === null}
                            onChange={(event) => {
                                setTimestamp(event.target.value);
                                setValidationError("");
                            }}
                        />
                        {timestamp.length > 0 && positionSeconds === null && (
                            <FieldError>Enter minutes:seconds or hours:minutes:seconds.</FieldError>
                        )}
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`highlight-end-${idSuffix}`}>
                            End
                        </FieldLabel>
                        <Input
                            id={`highlight-end-${idSuffix}`}
                            inputMode="numeric"
                            placeholder="09:50"
                            value={endTimestamp}
                            aria-invalid={Boolean(endMessage)}
                            onChange={(event) => setEndTimestamp(event.target.value)}
                        />
                        <FieldError>{endMessage}</FieldError>
                    </Field>
                </div>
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
