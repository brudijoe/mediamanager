import { useRef, useState, type SubmitEvent } from "react";
import { Link2 } from "lucide-react";
import { useNavigate } from "react-router";
import { AlreadyAddedError } from "@/api/api-error";
import { AddButton } from "@/components/common/add-button";
import { AlreadySavedNote } from "@/components/common/already-saved-note";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { useArtists, useCreateMusicArtist } from "@/hooks/useArtists";
import { ARTIST_GENDER_ITEMS, type ArtistGender } from "@/lib/artist-gender";
import { ARTIST_STATUS_ITEMS, type ArtistStatus } from "@/lib/artist-status";
import { ARTIST_TYPE_ITEMS, type ArtistType } from "@/lib/artist-type";
import { artistPath } from "@/lib/slug";
import { ArtistSelectField } from "./artist-select-field";

/**
 * "Add artist" with its dialog: an artist saved only for its music (ADR 0043). Name and picture
 * come from YouTube Music; type and gender start empty, because a wrong default would go unnoticed.
 */
export function AddArtistDialog() {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [type, setType] = useState<ArtistType | null>(null);
  const [gender, setGender] = useState<ArtistGender | null>(null);
  const [status, setStatus] = useState<ArtistStatus>("active");
  // Errors appear after the first try to save and vanish as soon as the field is filled.
  const [showErrors, setShowErrors] = useState(false);
  const urlRef = useRef<HTMLInputElement>(null);
  const typeRef = useRef<HTMLButtonElement>(null);
  const genderRef = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const create = useCreateMusicArtist();
  // The artists page around the dialog loads the same list and shows its errors.
  const { data: artists = [] } = useArtists({ throwOnError: false });

  let errorMessage = create.error?.message;
  let savedArtist;
  if (create.error instanceof AlreadyAddedError) {
    const { existingId } = create.error;
    savedArtist = artists.find((artist) => artist.id === existingId);
    if (savedArtist) {
      errorMessage = undefined;
    }
  }

  const urlError = showErrors && !url.trim() ? "Please paste a link." : undefined;
  const typeError = showErrors && !type ? "Please choose a type." : undefined;
  const genderError = showErrors && !gender ? "Please choose a gender." : undefined;

  function changeOpen(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setUrl("");
      setType(null);
      setGender(null);
      setStatus("active");
      setShowErrors(false);
      create.reset();
    }
  }

  function changeUrl(nextUrl: string) {
    setUrl(nextUrl);
    // The error or note was about the old link.
    if (create.isError) {
      create.reset();
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setShowErrors(true);
    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      urlRef.current?.focus();
      return;
    }
    if (!type) {
      typeRef.current?.focus();
      return;
    }
    if (!gender) {
      genderRef.current?.focus();
      return;
    }
    create.mutate({ url: trimmedUrl, type, gender, status }, {
      // The artists page hides artists without members, so lead to the new one.
      onSuccess: (artist) => navigate(artistPath(artist.name)),
    });
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger render={<AddButton label="Add artist" />} />
      <DialogContent className="sm:max-w-lg">
        {/* The browser cannot check the selects; handleSubmit marks the fields instead. */}
        <form onSubmit={handleSubmit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Add an artist for its music</DialogTitle>
            <DialogDescription>
              Name and picture come from YouTube Music. The artist is saved without members.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="new-artist-url">YouTube Music link (required)</FieldLabel>
            <InputGroup>
              <InputGroupInput
                ref={urlRef}
                id="new-artist-url"
                type="text"
                inputMode="url"
                maxLength={2048}
                placeholder="https://music.youtube.com/@artist"
                required
                aria-invalid={Boolean(urlError)}
                aria-describedby={urlError ? "new-artist-url-error" : undefined}
                value={url}
                onChange={(event) => changeUrl(event.target.value)}
              />
              <InputGroupAddon>
                <Link2 aria-hidden="true" />
              </InputGroupAddon>
            </InputGroup>
            <FieldError id="new-artist-url-error">{urlError}</FieldError>
          </Field>
          <ArtistSelectField
            id="new-artist-type"
            label="Type"
            items={ARTIST_TYPE_ITEMS}
            value={type}
            onValueChange={setType}
            required
            error={typeError}
            triggerRef={typeRef}
          />
          <ArtistSelectField
            id="new-artist-gender"
            label="Gender"
            items={ARTIST_GENDER_ITEMS}
            value={gender}
            onValueChange={setGender}
            required
            error={genderError}
            triggerRef={genderRef}
          />
          <ArtistSelectField
            id="new-artist-status"
            label="Status"
            items={ARTIST_STATUS_ITEMS}
            value={status}
            onValueChange={setStatus}
          />
          <FieldError>{errorMessage}</FieldError>
          {savedArtist && (
            <AlreadySavedNote thing="artist" to={artistPath(savedArtist.name)}>
              It is saved as "{savedArtist.name}".
            </AlreadySavedNote>
          )}
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
            <Button type="submit" disabled={create.isPending}>
              <PendingLabel pending={create.isPending} label="Add artist" pendingLabel="Adding…" />
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
