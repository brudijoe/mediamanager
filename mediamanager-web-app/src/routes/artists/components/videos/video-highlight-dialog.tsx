import { useState, type SubmitEvent } from "react";
import { Plus, Pencil } from "lucide-react";
import type { VideoDto, VideoHighlightDto, HighlightInput } from "@/types/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { KeywordCheckboxes } from "@/components/common/keyword-checkboxes";
import {
    Dialog,
    DialogClose,
} from "@/components/ui/dialog";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { WarningAlert } from "@/components/common/warning-alert";
import { formatYouTubeTimestamp, parseYouTubeTimestamp } from "@/lib/youtube-timestamp";
import { highlightTitle } from "./highlight-label";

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
 * with members, keywords, and an optional description.
 */
export function VideoHighlightDialog({
    video,
    highlight,
    isPending,
    error,
    onSave,
}: VideoHighlightDialogProps) {
    const [open, setOpen] = useState(false);
    const [description, setDescription] = useState(highlight?.description ?? "");
    const [timestamp, setTimestamp] = useState(formatOptionalTimestamp(highlight?.positionSeconds));
    const [endTimestamp, setEndTimestamp] = useState(formatOptionalTimestamp(highlight?.endSeconds));
    const [memberIds, setMemberIds] = useState(highlight?.members.map((member) => member.id) ?? []);
    const [keywords, setKeywords] = useState(highlight?.keywords ?? []);
    const [validationError, setValidationError] = useState("");
    // What the user had typed before the checkbox replaced it, so unchecking brings it back.
    const [descriptionBefore, setDescriptionBefore] = useState("");
    const positionSeconds = parseYouTubeTimestamp(timestamp);
    const endSeconds = parseYouTubeTimestamp(endTimestamp);
    const endMessage = endError(endTimestamp, positionSeconds, endSeconds, video.durationSeconds);
    const canSave = positionSeconds !== null && !endMessage;
    // Shows the name the highlight gets without a description, so the field can stay empty.
    const selectedMembers = video.members.filter((member) => memberIds.includes(member.id));
    const fallbackTitle = highlightTitle({ description: null, members: selectedMembers, keywords });
    // Offered only with both: members alone or keywords alone say too little.
    let membersAndKeywordsDescription = "";
    if (selectedMembers.length > 0 && keywords.length > 0) {
        membersAndKeywordsDescription = fallbackTitle;
    }
    const usesMembersAndKeywords = membersAndKeywordsDescription !== "" && description === membersAndKeywordsDescription;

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
            memberIds,
            keywords,
        }, () => setOpen(false));
    }

    const idSuffix = `${video.id}-${highlight?.id ?? "new"}`;
    const title = highlight ? highlightTitle(highlight) : "";

    // The button names what happens, so it differs between adding and editing.
    let submitLabel = highlight ? "Save highlight" : "Add highlight";
    if (isPending) submitLabel = highlight ? "Saving…" : "Adding…";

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
                    setValidationError("");
                }
            }}
        >
            <Button
                type="button"
                // "Add" sits at the end of the Highlights column like "Add link" in To-Watch; "Edit" is a small icon next to delete.
                variant={highlight ? "ghost" : "default"}
                size={highlight ? "icon-sm" : "sm"}
                className={highlight ? undefined : "w-full"}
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
                            {submitLabel}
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
                        <div className="grid gap-2 sm:grid-cols-2">
                            {video.members.map((member) => (
                                <Field key={member.id} orientation="horizontal" className="items-center gap-2">
                                    <Checkbox
                                        id={`highlight-member-${idSuffix}-${member.id}`}
                                        checked={memberIds.includes(member.id)}
                                        onCheckedChange={(checked) => setMemberIds((current) => checked
                                            ? [...new Set([...current, member.id])]
                                            : current.filter((id) => id !== member.id))}
                                    />
                                    <FieldLabel
                                        htmlFor={`highlight-member-${idSuffix}-${member.id}`}
                                        className="font-normal"
                                    >
                                        {member.name}
                                    </FieldLabel>
                                </Field>
                            ))}
                        </div>
                    ) : (
                        <WarningAlert title="This video has no members yet.">
                            Add them in the video details first, then assign them to a highlight.
                        </WarningAlert>
                    )}
                </FieldSet>
                <FieldSet className="gap-2">
                    <FieldLegend variant="label">Keywords</FieldLegend>
                    <KeywordCheckboxes
                        idPrefix={`highlight-keyword-${idSuffix}`}
                        selected={keywords}
                        onChange={setKeywords}
                    />
                </FieldSet>
                <Field>
                    <FieldLabel htmlFor={`highlight-description-${idSuffix}`}>
                        Description
                    </FieldLabel>
                    <Textarea
                        id={`highlight-description-${idSuffix}`}
                        maxLength={5000}
                        placeholder={fallbackTitle}
                        value={description}
                        onChange={(event) => {
                            setDescription(event.target.value);
                            setValidationError("");
                        }}
                        className="resize-y"
                    />
                </Field>
                {/* Like "Use channel and title as description" in the video details. */}
                <Field orientation="horizontal" className="items-start gap-2">
                    <Checkbox
                        id={`highlight-use-members-${idSuffix}`}
                        checked={usesMembersAndKeywords}
                        disabled={membersAndKeywordsDescription === ""}
                        onCheckedChange={(checked) => {
                            if (checked) {
                                setDescriptionBefore(description);
                                setDescription(membersAndKeywordsDescription);
                            } else {
                                setDescription(descriptionBefore);
                            }
                        }}
                    />
                    <FieldLabel
                        htmlFor={`highlight-use-members-${idSuffix}`}
                        className="min-w-0 font-normal break-words"
                    >
                        Use members and keywords as description
                    </FieldLabel>
                </Field>
                <FieldError>{validationError || error}</FieldError>
            </ScrollableDialogContent>
        </Dialog>
    );
}
