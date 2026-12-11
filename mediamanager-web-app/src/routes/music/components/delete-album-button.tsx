import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { destructiveGhostClassName } from "@/components/common/destructive-ghost";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { useDeleteAlbum } from "@/hooks/useAlbums";
import type { AlbumDto } from "@/types/types";
import { FieldError } from "@/components/ui/field";

export function DeleteAlbumButton({ album }: { album: Pick<AlbumDto, "id" | "title"> }) {
    const [open, setOpen] = useState(false);
    const deleteMutation = useDeleteAlbum();

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className={destructiveGhostClassName}
                aria-label={`Delete ${album.title}`}
                title="Delete album"
                onClick={() => setOpen(true)}
            >
                <Trash2 />
            </Button>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Delete this album?</DialogTitle>
                    <DialogDescription>
                        {album.title} and the ratings of its songs will be removed.
                    </DialogDescription>
                </DialogHeader>
                {deleteMutation.isError && (
                    <FieldError>{deleteMutation.error.message}</FieldError>
                )}
                <DialogFooter>
                    <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(album.id, { onSuccess: () => setOpen(false) })}
                    >
                        Delete album
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
