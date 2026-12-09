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

type DeleteVideoDialogProps = {
    link: LinkDto;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    isPending: boolean;
    error?: string;
    onDelete: (onSuccess: () => void) => void;
}

/**
 * Confirmation before a video is removed from an artist's collection.
 * Opened from the video actions menu.
 */
export function DeleteVideoDialog({
    link,
    open,
    onOpenChange,
    isPending,
    error,
    onDelete,
}: DeleteVideoDialogProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Delete this video?</DialogTitle>
                    <DialogDescription>
                        {link.title || link.url} will be removed from this artist and your saved links.
                    </DialogDescription>
                </DialogHeader>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={isPending}
                        onClick={() => onDelete(() => onOpenChange(false))}
                    >
                        {isPending ? "Deleting…" : "Delete video"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
