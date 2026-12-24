import { useState, type ReactElement, type SubmitEvent } from "react";
import type { KeywordDto } from "@/api/keywords";
import { InfoAlert } from "@/components/common/info-alert";
import { PendingLabel } from "@/components/common/pending-label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useKeywords } from "@/hooks/useKeywords";
import type { TagGroupInfo } from "@/lib/tag-groups";
import { otherGroupLabels } from "./other-group-labels";

// Same cleanup as the backend, so "Funny " is recognized as the existing "funny".
function normalize(name: string) {
    return name.trim().replace(/\s+/g, " ").toLowerCase();
}

type TagFormDialogProps = {
    group: TagGroupInfo;
    title: string;
    /** Text of the submit button, e.g. "Add topic". */
    submitLabel: string;
    /** Submit button text while saving, e.g. "Adding…". */
    pendingLabel: string;
    trigger: ReactElement;
    /** The tag to rename; left out for a new one. */
    tag?: KeywordDto;
    isPending: boolean;
    error?: string;
    /** Resets the mutation, so an old server error is gone when the dialog opens again. */
    onOpen: () => void;
    /** `existing` is a tag of another kind with this name, when adding. */
    onSave: (name: string, existing: KeywordDto | undefined, onSuccess: () => void) => void;
};

/**
 * Form for adding or renaming a tag of one kind. The existing ones of this kind are listed
 * (most used first), so it is easy to see whether a similar one is already there.
 */
export function TagFormDialog({ group, title, submitLabel, pendingLabel, trigger, tag, isPending, error, onOpen, onSave }: TagFormDialogProps) {
    const { data: allTags = [] } = useKeywords({ throwOnError: false });
    const initialName = tag?.name ?? "";
    const [open, setOpen] = useState(false);
    const [name, setName] = useState(initialName);
    // The name that was just saved. The list reloads before the dialog
    // closes, so without this the new tag would briefly count as a duplicate.
    const [savedName, setSavedName] = useState("");

    const groupTags = allTags.filter((item) => item.groups.includes(group.value));
    const normalizedName = normalize(name);
    const hasSameName = normalizedName === initialName;
    const isJustSaved = normalizedName === savedName;
    // The tag being renamed is allowed to keep its own name.
    let sameName: KeywordDto | undefined;
    if (!hasSameName && !isJustSaved) {
        sameName = allTags.find((item) => item.name === normalizedName);
    }

    let message = error;
    let info: string | undefined;
    if (sameName && sameName.groups.includes(group.value)) {
        message = `The ${group.singular} "${normalizedName}" already exists.`;
    } else if (sameName && tag) {
        // Two tags cannot become one by renaming, the backend refuses it.
        message = `"${normalizedName}" already exists under ${otherGroupLabels(sameName, group)}.`;
    } else if (sameName) {
        info = `"${normalizedName}" is already under ${otherGroupLabels(sameName, group)}. It will be offered in both.`;
    } else if (tag && tag.groups.length > 1) {
        info = `"${tag.name}" is also under ${otherGroupLabels(tag, group)} and is renamed there, too.`;
    }
    const nameTaken = sameName !== undefined && info === undefined;

    function submit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        setSavedName(normalizedName);
        onSave(name, sameName, () => setOpen(false));
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                setOpen(nextOpen);
                if (nextOpen) {
                    setName(initialName);
                    setSavedName("");
                    onOpen();
                }
            }}
        >
            <DialogTrigger render={trigger} />
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={submit} className="grid gap-4">
                    <DialogHeader>
                        <DialogTitle>{title}</DialogTitle>
                    </DialogHeader>
                    <Field>
                        <FieldLabel htmlFor="tag-name">{group.singularLabel}</FieldLabel>
                        <Input
                            id="tag-name"
                            placeholder={`e.g. ${group.example}`}
                            value={name}
                            maxLength={40}
                            autoFocus
                            onChange={(event) => setName(event.target.value)}
                        />
                        <FieldError>{message}</FieldError>
                    </Field>
                    {info && <InfoAlert title={info} />}
                    {groupTags.length > 0 && (
                        <FieldSet className="gap-2">
                            <FieldLegend variant="label">Existing {group.plural}</FieldLegend>
                            <ul aria-label={`Existing ${group.plural}`} className="flex flex-wrap gap-1">
                                {groupTags.map((item) => (
                                    <li key={item.id}>
                                        {/* The typed name is highlighted when it matches one. */}
                                        <Badge variant={item.name === normalizedName ? "default" : "secondary"}>
                                            {item.name}
                                        </Badge>
                                    </li>
                                ))}
                            </ul>
                        </FieldSet>
                    )}
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                        <Button
                            type="submit"
                            disabled={isPending || normalizedName === "" || hasSameName || nameTaken}
                        >
                            <PendingLabel pending={isPending} label={submitLabel} pendingLabel={pendingLabel} />
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
