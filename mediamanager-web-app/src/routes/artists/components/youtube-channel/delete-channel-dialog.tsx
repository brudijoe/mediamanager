import { useState } from "react";
import { Trash2 } from "lucide-react";
import type { YouTubeChannelDto } from "@/api/artists";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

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
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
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
                        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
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
