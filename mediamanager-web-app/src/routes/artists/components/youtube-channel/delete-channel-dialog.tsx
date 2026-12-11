import { useState } from "react";
import { Trash2 } from "lucide-react";
import type { YouTubeChannelDto } from "@/api/artists";
import { Button } from "@/components/ui/button";
import { destructiveGhostClassName } from "@/components/common/destructive-ghost";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";

type DeleteYouTubeChannelDialogProps = {
    channel: YouTubeChannelDto;
    isPending: boolean;
    error?: string;
    onDelete: (id: number, onSuccess: () => void) => void;
}

/**
 * Confirmation dialog for deleting a YouTube channel link.
 */
export function DeleteYouTubeChannelDialog({
    channel,
    isPending,
    error,
    onDelete,
}: DeleteYouTubeChannelDialogProps) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className={destructiveGhostClassName}
                aria-label={`Delete ${channel.name}`}
                title="Delete channel"
                onClick={() => setOpen(true)}
            >
                <Trash2 aria-hidden="true" />
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <div className="grid gap-4">
                        <DialogHeader>
                            <DialogTitle>Delete {channel.name}?</DialogTitle>
                            <DialogDescription>
                                This YouTube channel will be removed from this artist.
                            </DialogDescription>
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
                                onClick={() => onDelete(channel.id, () => setOpen(false))}
                            >
                                {isPending ? "Deleting…" : "Delete"}
                            </Button>
                        </DialogFooter>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
