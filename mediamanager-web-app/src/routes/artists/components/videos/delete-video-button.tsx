import { useState } from "react";
import { Trash2 } from "lucide-react";
import type { LinkDto } from "@/types/types";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

interface DeleteVideoButtonProps {
    link: LinkDto;
    isPending: boolean;
    error?: string;
    onDelete: (onSuccess: () => void) => void;
}

/**
 * Button trigger for deleting a video from an artist's collection.
 * Shows confirmation dialog before deletion.
 */
export function DeleteVideoButton({
    link,
    isPending,
    error,
    onDelete,
}: DeleteVideoButtonProps) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete ${link.title || "video"}`}
                title="Delete video"
                disabled={isPending}
                onClick={() => setOpen(true)}
            >
                <Trash2 aria-hidden="true" />
            </Button>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Delete this video?</DialogTitle>
                    <DialogDescription>
                        {link.title || link.url} will be removed from this artist and your saved links.
                    </DialogDescription>
                </DialogHeader>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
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
                        {isPending ? "Deleting…" : "Delete video"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
