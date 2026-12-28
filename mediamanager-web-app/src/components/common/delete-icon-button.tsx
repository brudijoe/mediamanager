import { useState, type ReactNode } from "react";
import { PendingLabel } from "@/components/common/pending-label";
import { Trash2 } from "lucide-react";
import { cn } from "cn";
import { destructiveGhostClassName } from "@/components/common/destructive-ghost";
import { playerControlClassName } from "@/components/common/player-control";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";

type DeleteIconButtonProps = {
    /** What is deleted, e.g. "album": the dialog asks "Delete this album?" and confirms with "Delete album". */
    thing: string;
    /** Name of the icon button; defaults to "Delete album". A list names the item, e.g. "Delete Peer". */
    label?: string;
    /** What will be removed, shown in the dialog. */
    description: ReactNode;
    isPending: boolean;
    error?: string;
    /** Called when the dialog opens, e.g. to clear the error of an earlier try. */
    onOpen?: () => void;
    /** Deletes. The dialog closes when it resolves and stays open with `error` when it throws. */
    onConfirm: () => unknown;
    /** On a video thumbnail it looks like the other controls there: outlined, on the player background. */
    onThumbnail?: boolean;
    /** Right of the breadcrumb, for the thing the whole page is about: outlined and as high as "Edit" beside it. */
    inHeader?: boolean;
};

/**
 * The trash icon at the bottom right of a card or at the end of a page's first row, with a dialog that asks first.
 * Cards and detail pages share it, so deleting looks and works the same everywhere.
 */
export function DeleteIconButton({ thing, label, description, isPending, error, onOpen, onConfirm, onThumbnail = false, inHeader = false }: DeleteIconButtonProps) {
    const [open, setOpen] = useState(false);
    const buttonLabel = label ?? `Delete ${thing}`;

    function changeOpen(nextOpen: boolean) {
        setOpen(nextOpen);
        if (nextOpen) {
            onOpen?.();
        }
    }

    async function confirm() {
        try {
            await onConfirm();
        } catch {
            // The caller shows the error through `error`.
            return;
        }
        setOpen(false);
    }

    return (
        <Dialog open={open} onOpenChange={changeOpen}>
            {/* Icon only: it sits next to the status and the edit button, and the dialog says in words what is deleted. */}
            <Button
                type="button"
                variant={onThumbnail || inHeader ? "outline" : "ghost"}
                size={inHeader ? "icon" : "icon-sm"}
                className={cn(destructiveGhostClassName, onThumbnail && playerControlClassName)}
                aria-label={buttonLabel}
                title={`Delete ${thing}`}
                disabled={isPending}
                onClick={() => changeOpen(true)}
            >
                <Trash2 aria-hidden="true" />
            </Button>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Delete this {thing}?</DialogTitle>
                    <DialogDescription className="break-words">{description}</DialogDescription>
                </DialogHeader>
                <FieldError>{error}</FieldError>
                <DialogFooter>
                    <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                    <Button type="button" variant="destructive" disabled={isPending} onClick={confirm}>
                        <PendingLabel pending={isPending} label={`Delete ${thing}`} pendingLabel="Deleting…" />
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
