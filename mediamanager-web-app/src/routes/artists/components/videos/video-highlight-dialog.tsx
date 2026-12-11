import { useState, type SubmitEvent } from "react";
import { Plus, Pencil } from "lucide-react";
import type { LinkDto, VideoHighlightDto, HighlightInput } from "@/types/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { KeywordCheckboxes } from "@/components/common/keyword-checkboxes";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { formatYouTubeTimestamp, parseYouTubeTimestamp } from "@/lib/youtube-timestamp";

type VideoHighlightDialogProps = {
    link: LinkDto;
    highlight?: VideoHighlightDto;
    disabled?: boolean;
    isPending: boolean;
    error?: string;
    onSave: (
        linkId: number,
        highlightId: number | undefined,
        input: HighlightInput,
        onSuccess: () => void,
    ) => void;
}

/**
 * Dialog for creating or editing a video highlight.
 * Allows setting time, members, and keywords.
 */
export function VideoHighlightDialog({
    link,
    highlight,
    disabled = false,
    isPending,
    error,
    onSave,
}: VideoHighlightDialogProps) {
    const [open, setOpen] = useState(false);
    const [description, setDescription] = useState(highlight?.description ?? "");
    const [timestamp, setTimestamp] = useState(highlight
        ? formatYouTubeTimestamp(highlight.positionSeconds)
        : "");
    const [memberIds, setMemberIds] = useState(highlight?.members.map((member) => member.id) ?? []);
    const [keywords, setKeywords] = useState(highlight?.keywords ?? []);
    const [validationError, setValidationError] = useState("");
    const positionSeconds = parseYouTubeTimestamp(timestamp);

    function submit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!description.trim()) {
            setValidationError("Enter a description for this highlight.");
            return;
        }
        if (positionSeconds === null) {
            setValidationError("Enter a valid time such as 05:25.");
            return;
        }

        onSave(link.id, highlight?.id, {
            description: description.trim(),
            positionSeconds,
            memberIds,
            keywords,
        }, () => setOpen(false));
    }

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
                    setTimestamp(highlight ? formatYouTubeTimestamp(highlight.positionSeconds) : "");
                    setMemberIds(highlight?.members.map((member) => member.id) ?? []);
                    setKeywords(highlight?.keywords ?? []);
                    setValidationError("");
                }
            }}
        >
            <Button
                type="button"
                // "Add" looks like the other "+ Add …" main actions; "Edit" is a small icon next to play and delete.
                variant={highlight ? "ghost" : "default"}
                size={highlight ? "icon-sm" : "sm"}
                aria-label={highlight
                    ? `Edit highlight ${highlight.description}`
                    : `Add highlight to ${link.title || "video"}`}
                title={highlight ? "Edit highlight" : "Add highlight"}
                disabled={disabled}
                onClick={() => setOpen(true)}
            >
                {highlight
                    ? <Pencil aria-hidden="true" />
                    : <><Plus aria-hidden="true" /> Add highlight</>}
            </Button>
            <DialogContent className="h-[min(90dvh,48rem)] max-h-[calc(100dvh-2rem)] grid-rows-[minmax(0,1fr)] overflow-hidden sm:max-w-2xl">
                <form onSubmit={submit} className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-0">
                    <DialogHeader className="pb-4">
                        <DialogTitle>{highlight ? "Edit highlight" : "Add highlight"}</DialogTitle>
                        <DialogDescription>
                            Save a memorable moment from {link.title || "this video"}.
                        </DialogDescription>
                    </DialogHeader>
                    {/* The scroll area clips overflow, so the content gets room for the focus ring. -ml-1 keeps it aligned with the header. */}
                    <ScrollArea className="-ml-1 min-h-0">
                        <div className="grid gap-4 py-1 pr-3 pl-1">
                            <Field>
                                <FieldLabel htmlFor={`highlight-description-${link.id}-${highlight?.id ?? "new"}`}>
                                    Description
                                </FieldLabel>
                                <Textarea
                                    id={`highlight-description-${link.id}-${highlight?.id ?? "new"}`}
                                    required
                                    maxLength={5000}
                                    rows={3}
                                    value={description}
                                    onChange={(event) => {
                                        setDescription(event.target.value);
                                        setValidationError("");
                                    }}
                                />
                            </Field>
                            <Field>
                                <FieldLabel htmlFor={`highlight-timestamp-${link.id}-${highlight?.id ?? "new"}`}>
                                    Time
                                </FieldLabel>
                                <Input
                                    id={`highlight-timestamp-${link.id}-${highlight?.id ?? "new"}`}
                                    inputMode="numeric"
                                    placeholder="05:25"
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
                                <FieldLabel>Members</FieldLabel>
                                {link.members.length > 0 ? (
                                    <div className="grid gap-2 sm:grid-cols-2">
                                        {link.members.map((member) => (
                                            <Field key={member.id} orientation="horizontal" className="items-center gap-2">
                                                <Checkbox
                                                    id={`highlight-member-${link.id}-${highlight?.id ?? "new"}-${member.id}`}
                                                    checked={memberIds.includes(member.id)}
                                                    onCheckedChange={(checked) => setMemberIds((current) => checked
                                                        ? [...new Set([...current, member.id])]
                                                        : current.filter((id) => id !== member.id))}
                                                />
                                                <FieldLabel
                                                    htmlFor={`highlight-member-${link.id}-${highlight?.id ?? "new"}-${member.id}`}
                                                    className="font-normal"
                                                >
                                                    {member.name}
                                                </FieldLabel>
                                            </Field>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted-foreground">
                                        Add members to the video before assigning them to a highlight.
                                    </p>
                                )}
                            </Field>
                            <Field>
                                <FieldLabel>Keywords</FieldLabel>
                                <KeywordCheckboxes
                                    idPrefix={`highlight-keyword-${link.id}-${highlight?.id ?? "new"}`}
                                    selected={keywords}
                                    onChange={setKeywords}
                                />
                            </Field>
                            <FieldError>{validationError || error}</FieldError>
                        </div>
                    </ScrollArea>
                    <DialogFooter className="mt-4 flex-row justify-end">
                        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isPending || !description.trim() || positionSeconds === null}>
                            {submitLabel}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
