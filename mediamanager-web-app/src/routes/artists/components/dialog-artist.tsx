import { Button } from "@/components/ui/button";
import { PendingLabel } from "@/components/common/pending-label";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { useUpdateArtist } from "@/hooks/useArtists";
import type { ArtistDto, ArtistInput, ArtistWithMembersDto } from "@/api/artists";
import { ARTIST_TYPE_ITEMS, type ArtistType } from "@/lib/artist-type";
import { ARTIST_GENDER_ITEMS, type ArtistGender } from "@/lib/artist-gender";
import { ARTIST_STATUS_ITEMS, type ArtistStatus } from "@/lib/artist-status";
import { ArtistSelectField } from "./artist-select-field";

type DialogArtistProps = {
  artist: ArtistWithMembersDto;
  trigger: React.ReactElement;
  /** Called with the saved artist, e.g. to follow a renamed artist's new URL. */
  onSaved?: (artist: ArtistDto) => void;
};

/** Edits an artist. New ones come from "Add artist" (AddArtistDialog) or, with members, from kprofiles. */
export function DialogArtist({ artist, trigger, onSaved }: DialogArtistProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<ArtistType>("group");
  const [gender, setGender] = useState<ArtistGender>("mixed");
  const [status, setStatus] = useState<ArtistStatus>("active");
  const [isMusicOnly, setIsMusicOnly] = useState(false);
  const mutation = useUpdateArtist();
  // With members it is always a full artist, so there is nothing to choose.
  const canBeMusicOnly = artist.members.length === 0;

  function handleOpenChange(nextOpen: boolean) {
    // Fill the form on every open, so it shows the current artist and not old, unsaved input.
    if (nextOpen) {
      setName(artist.name);
      setType(artist.type);
      setGender(artist.gender);
      setStatus(artist.status);
      setIsMusicOnly(artist.isMusicOnly);
      mutation.reset();
    }
    setOpen(nextOpen);
  }

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const input: ArtistInput = { name: name.trim(), type, gender, status };
    if (canBeMusicOnly) {
      input.isMusicOnly = isMusicOnly;
    }
    mutation.mutate({ id: artist.id, ...input }, {
      onSuccess: (saved) => {
        setOpen(false);
        onSaved?.(saved);
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={trigger} />
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Edit {artist.name}</DialogTitle>
            <DialogDescription>Change the name, type, gender, or status of this artist.</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="artist-name">Artist name *</FieldLabel>
            <Input
              id="artist-name"
              name="name"
              type="text"
              maxLength={100}
              placeholder="e.g., fromis_9"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <ArtistSelectField id="artist-type" label="Type" items={ARTIST_TYPE_ITEMS} value={type} onValueChange={setType} />
          <ArtistSelectField id="artist-gender" label="Gender" items={ARTIST_GENDER_ITEMS} value={gender} onValueChange={setGender} />
          <ArtistSelectField id="artist-status" label="Status" items={ARTIST_STATUS_ITEMS} value={status} onValueChange={setStatus} />
          {canBeMusicOnly && (
            <Field orientation="horizontal">
              <Checkbox id="artist-music-only" checked={isMusicOnly} onCheckedChange={setIsMusicOnly} />
              <FieldLabel htmlFor="artist-music-only">Music only</FieldLabel>
            </Field>
          )}
          <FieldError>{mutation.isError ? mutation.error.message : undefined}</FieldError>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
            <Button
              type="submit"
              className="font-semibold"
              disabled={mutation.isPending || !name.trim()}
            >
              <PendingLabel pending={mutation.isPending} label="Save artist" pendingLabel="Saving…" />
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
