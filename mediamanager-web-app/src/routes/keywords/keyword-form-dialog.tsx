import { useState, type ReactElement, type SubmitEvent } from "react";
import type { KeywordDto, KeywordInput } from "@/api/keywords";
import { ChoiceChips } from "@/components/common/choice-chips";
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
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useKeywords } from "@/hooks/useKeywords";
import { KEYWORD_GROUPS, type KeywordGroup } from "@/lib/keyword-groups";

// Same cleanup as the backend, so "Funny " is recognized as the existing "funny".
function normalize(name: string) {
    return name.trim().replace(/\s+/g, " ").toLowerCase();
}

type KeywordFormDialogProps = {
    title: string;
    /** Text of the submit button, e.g. "Add keyword". */
    submitLabel: string;
    /** Submit button text while saving, e.g. "Adding…". */
    pendingLabel: string;
    trigger: ReactElement;
    /** The keyword to edit; left out for a new one. */
    keyword?: KeywordDto;
    isPending: boolean;
    error?: string;
    /** Resets the mutation, so an old server error is gone when the dialog opens again. */
    onOpen: () => void;
    onSave: (input: KeywordInput, onSuccess: () => void) => void;
};

/**
 * Form for adding or editing a keyword: its name and where it is offered (ADR 0036). The existing keywords are listed
 * (most used first), so it is easy to see whether a similar one is already there.
 */
export function KeywordFormDialog({ title, submitLabel, pendingLabel, trigger, keyword, isPending, error, onOpen, onSave }: KeywordFormDialogProps) {
    const { data: keywords = [] } = useKeywords({ throwOnError: false });
    const initialName = keyword?.name ?? "";
    // Nothing chosen for a new one: a wrong guess would put a topic into the artists' list.
    const initialGroups = keyword?.groups ?? [];
    const [open, setOpen] = useState(false);
    const [name, setName] = useState(initialName);
    const [groups, setGroups] = useState<KeywordGroup[]>(initialGroups);
    const [saveAttempted, setSaveAttempted] = useState(false);
    // The name that was just saved. The keyword list reloads before the dialog
    // closes, so without this the new keyword would briefly count as a duplicate.
    const [savedName, setSavedName] = useState("");

    const normalizedName = normalize(name);
    const hasSameName = normalizedName === initialName;
    const hasSameGroups = groups.length === initialGroups.length && groups.every((group) => initialGroups.includes(group));
    const groupsMissing = saveAttempted && groups.length === 0;
    // The keyword being edited is allowed to keep its own name.
    const isJustSaved = normalizedName === savedName;
    const alreadyExists = !hasSameName && !isJustSaved && keywords.some((keyword) => keyword.name === normalizedName);

    let message = error;
    if (alreadyExists) {
        message = `The keyword "${normalizedName}" already exists.`;
    }

    function toggleGroup(group: KeywordGroup) {
        if (groups.includes(group)) {
            setGroups(groups.filter((item) => item !== group));
        } else {
            setGroups([...groups, group]);
        }
    }

    function submit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        setSaveAttempted(true);
        if (groups.length === 0) {
            return;
        }
        setSavedName(normalizedName);
        onSave({ name, groups }, () => setOpen(false));
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                setOpen(nextOpen);
                if (nextOpen) {
                    setName(initialName);
                    setGroups(initialGroups);
                    setSaveAttempted(false);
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
                        <FieldLabel htmlFor="keyword-name">Keyword</FieldLabel>
                        <Input
                            id="keyword-name"
                            placeholder="e.g. bickering"
                            value={name}
                            maxLength={40}
                            autoFocus
                            onChange={(event) => setName(event.target.value)}
                        />
                        <FieldError>{message}</FieldError>
                    </Field>
                    <FieldSet className="gap-2">
                        <FieldLegend variant="label">
                            Used for <span className="font-normal text-muted-foreground">(required)</span>
                        </FieldLegend>
                        <ChoiceChips kind="status" options={KEYWORD_GROUPS} selected={groups} onToggle={toggleGroup} />
                        <FieldDescription>
                            Topics say what an Entertainment video is about, e.g. movies.
                        </FieldDescription>
                        <FieldError>{groupsMissing && "Choose at least one."}</FieldError>
                    </FieldSet>
                    {keywords.length > 0 && (
                        <FieldSet className="gap-2">
                            <FieldLegend variant="label">Existing keywords</FieldLegend>
                            <ul aria-label="Existing keywords" className="flex flex-wrap gap-1">
                                {keywords.map((keyword) => (
                                    <li key={keyword.id}>
                                        {/* The typed name is highlighted when it matches a keyword. */}
                                        <Badge variant={keyword.name === normalizedName ? "default" : "secondary"}>
                                            {keyword.name}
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
                            disabled={isPending || normalizedName === "" || (hasSameName && hasSameGroups) || alreadyExists}
                        >
                            <PendingLabel pending={isPending} label={submitLabel} pendingLabel={pendingLabel} />
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
