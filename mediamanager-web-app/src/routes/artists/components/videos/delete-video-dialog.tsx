import type { VideoDto } from "@/types/types";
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

type DeleteVideoDialogProps = {
    video: VideoDto;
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
    video,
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
                        {video.title || video.url} will be removed from this artist and your saved videos.
                    </DialogDescription>
                </DialogHeader>
                {error && <FieldError>{error}</FieldError>}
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
