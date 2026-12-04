import { useState } from "react";
import type { ArtistDto } from "@/api/artists";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

interface DeleteArtistDialogProps {
    artist: ArtistDto;
    hasMembers: boolean;
    isPending: boolean;
    error?: string;
    onDelete: (id: number, onSuccess: () => void) => void;
}

/**
 * Confirmation dialog for deleting an artist.
 * Prevents deletion if artist has members (must remove members first).
 */
export function DeleteArtistDialog({
    artist,
    hasMembers,
    isPending,
    error,
    onDelete,
}: DeleteArtistDialogProps) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button
                type="button"
                variant="ghost"
                disabled={hasMembers}
                title={hasMembers ? "Remove this artist's members first." : undefined}
                onClick={() => setOpen(true)}
            >
                Delete
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <div className="grid gap-4">
                        <DialogHeader>
                            <DialogTitle>Delete {artist.name}?</DialogTitle>
                            <DialogDescription>
                                Artists assigned to saved links cannot be deleted.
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
                                onClick={() => onDelete(artist.id, () => setOpen(false))}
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
