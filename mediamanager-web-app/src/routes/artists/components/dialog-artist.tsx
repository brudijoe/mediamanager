import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { useCreateArtist, useUpdateArtist } from "@/hooks/useArtists";
import type { ArtistDto, ArtistInput } from "@/api/artists";

type Gender = NonNullable<ArtistInput["gender"]>;
type Status = NonNullable<ArtistInput["status"]>;

interface DialogArtistProps {
  /** When set, the dialog edits this artist instead of creating a new one. */
  artist?: ArtistDto;
  trigger: React.ReactElement;
  /** Called with the saved artist, e.g. to follow a renamed artist's new URL. */
  onSaved?: (artist: ArtistDto) => void;
}

export function DialogArtist({ artist, trigger, onSaved }: DialogArtistProps) {
  const isEditing = artist !== undefined;
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [genre, setGenre] = useState("");
  const [gender, setGender] = useState<Gender>("mixed");
  const [status, setStatus] = useState<Status>("active");
  const createMutation = useCreateArtist();
  const updateMutation = useUpdateArtist();
  const mutation = isEditing ? updateMutation : createMutation;

  function handleOpenChange(nextOpen: boolean) {
    // Fill the form on every open, so it shows the current artist and not old, unsaved input.
    if (nextOpen) {
      setName(artist?.name ?? "");
      setGenre(artist?.genre ?? "");
      setGender(artist?.gender ?? "mixed");
      setStatus(artist?.status ?? "active");
      mutation.reset();
    }
    setOpen(nextOpen);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input: ArtistInput = { name: name.trim(), genre: genre.trim() || null, gender, status };
    const onSuccess = (saved: ArtistDto) => {
      setOpen(false);
      onSaved?.(saved);
    };

    if (isEditing) {
      updateMutation.mutate({ id: artist.id, ...input }, { onSuccess });
    } else {
      createMutation.mutate(input, { onSuccess });
    }
  }

  let submitLabel = isEditing ? "Save" : "Create artist";
  if (mutation.isPending) {
    submitLabel = isEditing ? "Saving…" : "Creating…";
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={trigger} />
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{isEditing ? `Edit ${artist.name}` : "Add a new artist"}</DialogTitle>
            <DialogDescription>
              {isEditing
                ? "Change the name, genre, type, or status of this artist."
                : "Create a new artist profile to organize videos."}
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="artist-name">Artist name *</FieldLabel>
            <Input
              id="artist-name"
              name="name"
              type="text"
              placeholder="e.g., fromis_9"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="artist-genre">Genre</FieldLabel>
            <Input
              id="artist-genre"
              name="genre"
              type="text"
              placeholder="e.g., K-Pop, K-Rap"
              value={genre}
              onChange={(event) => setGenre(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="artist-gender">Gender/Type</FieldLabel>
            <Select value={gender} onValueChange={(value) => setGender(value as Gender)}>
              <SelectTrigger id="artist-gender" className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                  <SelectLabel>Gender</SelectLabel>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="mixed">Mixed</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="artist-status">Status</FieldLabel>
            <Select value={status} onValueChange={(value) => setStatus(value as Status)}>
              <SelectTrigger id="artist-status" className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                  <SelectLabel>Status</SelectLabel>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="disbanded">Disbanded</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <FieldError>{mutation.isError ? mutation.error.message : undefined}</FieldError>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
            <Button
              type="submit"
              className="font-semibold"
              disabled={mutation.isPending || !name.trim()}
            >
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
