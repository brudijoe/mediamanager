import { useState } from "react";
import { Trash2 } from "lucide-react";
import type { VideoHighlightDto } from "@/types/types";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";

type DeleteVideoHighlightButtonProps = {
    highlight: VideoHighlightDto;
    isPending: boolean;
    error?: string;
    onDelete: (onSuccess: () => void) => void;
}

/**
 * Button trigger for deleting a highlight from a video.
 * Shows confirmation dialog before deletion.
 */
export function DeleteVideoHighlightButton({
    highlight,
    isPending,
    error,
    onDelete,
}: DeleteVideoHighlightButtonProps) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete highlight ${highlight.description}`}
                title="Delete highlight"
                disabled={isPending}
                onClick={() => setOpen(true)}
            >
                <Trash2 aria-hidden="true" />
            </Button>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Delete this highlight?</DialogTitle>
                    <DialogDescription>{highlight.description}</DialogDescription>
                </DialogHeader>
                {error && <FieldError>{error}</FieldError>}
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={isPending}
                        onClick={() => onDelete(() => setOpen(false))}
                    >
                        {isPending ? "Deleting…" : "Delete highlight"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
