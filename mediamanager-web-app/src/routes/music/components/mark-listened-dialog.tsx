import { useState } from "react";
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
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useArtists } from "@/hooks/useArtists";
import { useUpdateAlbum } from "@/hooks/useAlbums";
import { ArtistSelectGroups, type ArtistSelectItem } from "@/routes/videos/components/artist-select-groups";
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
    const [selectedArtistId, setSelectedArtistId] = useState<string | null>(null);
    const artistId = selectedArtistId ?? (matchingArtist ? String(matchingArtist.id) : null);

    const artistItems: ArtistSelectItem[] = [
        { label: "Select an artist", value: null, disbanded: false },
        ...artists.map((artist) => ({
            label: `${artist.name}${artist.genre ? ` · ${artist.genre}` : ""}`,
            value: String(artist.id),
            disbanded: artist.status === "disbanded",
        })),
    ];

    function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (artistId === null) {
            return;
        }
        updateMutation.mutate(
            { id: album.id, changes: { status: "listened", artistId: Number(artistId) } },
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
                        <Select
                            items={artistItems}
                            value={artistId}
                            onValueChange={(value) => setSelectedArtistId(value)}
                            disabled={artistsPending}
                        >
                            <SelectTrigger id={`album-artist-${album.id}`} className="h-10 w-full" aria-required>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                                <ArtistSelectGroups items={artistItems} />
                            </SelectContent>
                        </Select>
                    </Field>
                    {artistsError && (
                        <p role="alert" className="text-sm text-destructive">Artists could not be loaded.</p>
                    )}
                    <FieldError>{updateMutation.isError ? updateMutation.error.message : undefined}</FieldError>
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                        <Button type="submit" disabled={artistId === null || updateMutation.isPending}>
                            {updateMutation.isPending ? "Saving…" : "Mark as listened"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
