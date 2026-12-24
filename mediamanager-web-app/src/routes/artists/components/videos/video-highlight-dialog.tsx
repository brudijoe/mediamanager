import { useRef, useState, type SubmitEvent } from "react";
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
import { TimeInput } from "@/components/common/time-input";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { DescriptionTextarea } from "@/components/common/description-textarea";
import { InfoAlert } from "@/components/common/info-alert";
import { WarningAlert } from "@/components/common/warning-alert";
import { highlightKeywordGroups } from "@/lib/keyword-groups";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";
import { followMembersAndKeywords, formatHighlightTime, highlightTitle, membersAndKeywordsTitle } from "./highlight-label";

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
        return { variant: "default", size: "default", className: "w-full" } as const;
    }
    if (onThumbnail) {
        return { variant: "outline", size: "icon-sm", className: cn("text-muted-foreground", playerControlClassName) } as const;
    }
    return { variant: "ghost", size: "icon-sm", className: undefined } as const;
}

const NOT_A_TIME = "Enter a time like 09:25.";

/** Why the start cannot be saved, or "" when it is fine. A missing one is only an error after a save attempt. */
function startError(startSeconds: number | null, invalid: boolean, saveAttempted: boolean) {
    if (invalid) {
        return NOT_A_TIME;
    }
    if (startSeconds === null && saveAttempted) {
        return "Enter the start of the scene.";
    }
    return "";
}

/** Why the end cannot be saved, or "" when it is empty (it is optional) or fine. */
function endError(endSeconds: number | null, invalid: boolean, startSeconds: number | null, durationSeconds: number | null) {
    if (invalid) {
        return NOT_A_TIME;
    }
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
 * with members, an optional rating, keywords, and an optional description. Built like the
 * extension's editor (scene-fields.tsx), without what needs the player beside it. The times of
 * a saved highlight are only shown: just the extension on YouTube shows the scene they cut.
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
    // Only for a new highlight; a saved one keeps its times.
    const [startSeconds, setStartSeconds] = useState<number | null>(null);
    const [endSeconds, setEndSeconds] = useState<number | null>(null);
    // The typed text is no time. Without this, saving would silently keep the time from before.
    const [startInvalid, setStartInvalid] = useState(false);
    const [endInvalid, setEndInvalid] = useState(false);
    const [saveAttempted, setSaveAttempted] = useState(false);
    const startField = useRef<HTMLInputElement>(null);
    const endField = useRef<HTMLInputElement>(null);
    const [memberIds, setMemberIds] = useState(highlight?.members.map((member) => member.id) ?? []);
    const [keywords, setKeywords] = useState(highlight?.keywords ?? []);
    const [rating, setRating] = useState(highlight?.rating ?? null);
    const startMessage = startError(startSeconds, startInvalid, saveAttempted);
    const endMessage = endError(endSeconds, endInvalid, startSeconds, video.durationSeconds);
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
        if (highlight) {
            // The current times, also when the extension changed them while this dialog was open.
            save(highlight.positionSeconds, highlight.endSeconds);
            return;
        }

        setSaveAttempted(true);
        if (startSeconds === null || startInvalid) {
            startField.current?.focus();
            return;
        }
        if (endMessage) {
            endField.current?.focus();
            return;
        }
        save(startSeconds, endSeconds);
    }

    function save(positionSeconds: number, savedEndSeconds: number | null) {
        onSave(video.id, highlight?.id, {
            description: description.trim() || null,
            positionSeconds,
            endSeconds: savedEndSeconds,
            rating,
            memberIds,
            keywords,
        }, () => setOpen(false));
    }

    /** Opens with the saved highlight, or empty for a new one, never with changes left from last time. */
    function openDialog() {
        setDescription(highlight?.description ?? "");
        setStartSeconds(null);
        setEndSeconds(null);
        setStartInvalid(false);
        setEndInvalid(false);
        setSaveAttempted(false);
        setMemberIds(highlight?.members.map((member) => member.id) ?? []);
        setKeywords(highlight?.keywords ?? []);
        setRating(highlight?.rating ?? null);
        setOpen(true);
    }

    const hasArtist = video.artistId !== null;
    const inEntertainment = video.entertainmentChannelId !== null;
    // Without an artist, Entertainment has no members, so there is nothing to choose or to add.
    const showsMembers = hasArtist || !inEntertainment || video.members.length > 0;

    const idSuffix = `${video.id}-${highlight?.id ?? "new"}`;
    const title = highlight ? highlightTitle(highlight) : "";

    // The button names what happens, so it differs between adding and editing.
    const submitLabel = highlight ? "Save highlight" : "Add highlight";
    const pendingLabel = highlight ? "Saving…" : "Adding…";

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <Button
                type="button"
                // "Add" sits at the end of the Highlights column like "Add video" in To-Watch; "Edit" is a small icon next to delete.
                {...triggerLook(highlight !== undefined, onThumbnail)}
                aria-label={highlight
                    ? `Edit highlight ${title}`
                    : `Add highlight to ${video.title || "video"}`}
                title={highlight ? "Edit highlight" : "Add highlight"}
                onClick={openDialog}
            >
                {highlight
                    ? <Pencil aria-hidden="true" />
                    : <><Plus aria-hidden="true" /> Add highlight</>}
            </Button>
            <ScrollableDialogContent
                title={highlight ? "Edit highlight" : "Add highlight"}
                description={`Save a scene from ${video.title || "this video"}.`}
                onSubmit={submit}
                // Required times are checked in submit(), which shows why and moves the focus there.
                noValidate
                fitContent
                footer={
                    <>
                        <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                        <Button type="submit" disabled={isPending}>
                            <PendingLabel pending={isPending} label={submitLabel} pendingLabel={pendingLabel} />
                        </Button>
                    </>
                }
            >
                <FieldSet className="gap-2">
                    <FieldLegend variant="label">Duration</FieldLegend>
                    {highlight ? (
                        <>
                            <p className="font-mono text-sm tabular-nums">{formatHighlightTime(highlight)}</p>
                            <InfoAlert title="The duration can only be changed in the extension.">
                                There you see the scene on YouTube while you change it.
                            </InfoAlert>
                        </>
                    ) : (
                        <>
                            {/* "from – to" in one line, like "09:25–09:50" in the lists. */}
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="flex items-center">
                                    <TimeInput
                                        label="Start"
                                        seconds={startSeconds}
                                        durationSeconds={video.durationSeconds}
                                        onChange={setStartSeconds}
                                        onClear={() => setStartSeconds(null)}
                                        onInvalidChange={setStartInvalid}
                                        hasError={Boolean(startMessage)}
                                        required
                                        inputRef={startField}
                                        className="h-7"
                                    />
                                </div>
                                <span aria-hidden="true" className="text-muted-foreground">–</span>
                                <div className="flex items-center">
                                    <TimeInput
                                        label="End"
                                        seconds={endSeconds}
                                        durationSeconds={video.durationSeconds}
                                        onChange={setEndSeconds}
                                        onClear={() => setEndSeconds(null)}
                                        onInvalidChange={setEndInvalid}
                                        hasError={Boolean(endMessage)}
                                        inputRef={endField}
                                        className="h-7"
                                    />
                                </div>
                            </div>
                            <FieldError>{startMessage}</FieldError>
                            <FieldError>{endMessage}</FieldError>
                        </>
                    )}
                </FieldSet>
                {showsMembers && (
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
                )}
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
                        groups={highlightKeywordGroups({ hasArtist, inEntertainment })}
                        selected={keywords}
                        onChange={(next) => changeChoice(memberIds, next)}
                    />
                </FieldSet>
                <Field className="gap-2">
                    <FieldLabel htmlFor={`highlight-description-${idSuffix}`}>
                        Description
                    </FieldLabel>
                    <DescriptionTextarea
                        id={`highlight-description-${idSuffix}`}
                        maxLength={5000}
                        placeholder={fallbackTitle}
                        value={description}
                        savedValue={highlight?.description?.trim() ?? ""}
                        onValueChange={setDescription}
                        // As high as its text; it grows a little with longer text, then scrolls, like in the extension.
                        className="max-h-24 resize-none"
                    />
                </Field>
                <FieldError>{error}</FieldError>
            </ScrollableDialogContent>
        </Dialog>
    );
}
