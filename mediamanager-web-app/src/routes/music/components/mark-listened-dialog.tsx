import { useState } from "react";
import { PendingLabel } from "@/components/common/pending-label";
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { useArtists } from "@/hooks/useArtists";
import { useUpdateAlbum } from "@/hooks/useAlbums";
import { ArtistCombobox } from "@/components/common/artist-combobox";
import type { AlbumDto } from "@/types/types";

type MarkListenedDialogProps = {
    album: Pick<AlbumDto, "id" | "title" | "artistName">;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

/** Listened albums move to their artist page, so an artist is required first. */
export function MarkListenedDialog({ album, open, onOpenChange }: MarkListenedDialogProps) {
    const { data: artists = [], isPending: artistsPending, isError: artistsError } = useArtists({ throwOnError: false });
    const updateMutation = useUpdateAlbum();
    // Preselect the artist with the name YouTube Music shows, if it exists.
    const matchingArtist = artists.find((artist) =>
        artist.name.toLocaleLowerCase() === album.artistName.toLocaleLowerCase());
    const [selectedArtistId, setSelectedArtistId] = useState<number | null>(null);
    const artistId = selectedArtistId ?? matchingArtist?.id ?? null;

    function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (artistId === null) {
            return;
        }
        updateMutation.mutate(
            { id: album.id, changes: { status: "listened", artistId } },
            { onSuccess: () => onOpenChange(false) },
        );
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleSubmit} className="grid gap-4">
                    <DialogHeader>
                        <DialogTitle>Mark as listened</DialogTitle>
                        <DialogDescription>
                            Choose the artist for {album.title}. The album then moves to the artist's music page.
                        </DialogDescription>
                    </DialogHeader>
                    <Field>
                        <FieldLabel htmlFor={`album-artist-${album.id}`}>Artist</FieldLabel>
                        <ArtistCombobox
                            id={`album-artist-${album.id}`}
                            artists={artists}
                            value={artistId}
                            onValueChange={setSelectedArtistId}
                            disabled={artistsPending}
                            required
                        />
                    </Field>
                    {artistsError && (
                        <FieldError>Artists could not be loaded.</FieldError>
                    )}
                    <FieldError>{updateMutation.isError ? updateMutation.error.message : undefined}</FieldError>
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                        <Button type="submit" disabled={artistId === null || updateMutation.isPending}>
                            <PendingLabel pending={updateMutation.isPending} label="Mark as listened" pendingLabel="Saving…" />
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
