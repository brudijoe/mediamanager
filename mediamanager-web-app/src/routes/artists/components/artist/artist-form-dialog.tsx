import { useState, type FormEvent } from "react";
import type { ArtistDto, ArtistInput } from "@/api/artists";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type ArtistSave = (input: ArtistInput, onSuccess: () => void) => void;

interface ArtistFormDialogProps {
    artist?: ArtistDto;
    isPending: boolean;
    error?: string;
    onSave: ArtistSave;
}

/**
 * Dialog for creating or editing an artist.
 * Collects artist name and optional genre information.
 */
export function ArtistFormDialog({ artist, isPending, error, onSave }: ArtistFormDialogProps) {
    const [open, setOpen] = useState(false);
    const [name, setName] = useState(artist?.name ?? "");
    const [genre, setGenre] = useState(artist?.genre ?? "");

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmedName = name.trim();
        if (!trimmedName) return;

        onSave(
            { name: trimmedName, genre: genre.trim() || null },
            () => setOpen(false),
        );
    }

    return (
        <>
            <Button
                type="button"
                variant={artist ? "outline" : "default"}
                onClick={() => {
                    setName(artist?.name ?? "");
                    setGenre(artist?.genre ?? "");
                    setOpen(true);
                }}
            >
                {artist ? "Edit" : "Add artist"}
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-lg">
                    <form onSubmit={handleSubmit} className="grid gap-4">
                        <DialogHeader>
                            <DialogTitle>{artist ? `Edit ${artist.name}` : "Add an artist"}</DialogTitle>
                            <DialogDescription>
                                Add an artist or group and optionally set its music genre.
                            </DialogDescription>
                        </DialogHeader>
                        <Field>
                            <FieldLabel htmlFor="artist-name">Artist name</FieldLabel>
                            <Input
                                id="artist-name"
                                required
                                maxLength={100}
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                            />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="artist-genre">Music genre (optional)</FieldLabel>
                            <Input
                                id="artist-genre"
                                maxLength={100}
                                placeholder="For example, K-Pop or K-Rap"
                                value={genre}
                                onChange={(event) => setGenre(event.target.value)}
                            />
                        </Field>
                        <FieldError>{error}</FieldError>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isPending || !name.trim()}>
                                {isPending ? "Saving…" : "Save"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
