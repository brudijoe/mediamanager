import { useState } from "react";
import { PendingLabel } from "@/components/common/pending-label";
import { Link2, Plus } from "lucide-react";
import { AlreadyAddedError } from "@/api/api-error";
import { AlreadySavedNote } from "@/components/common/already-saved-note";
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
import { useAlbums, useCreateAlbum } from "@/hooks/useAlbums";
import { useArtists } from "@/hooks/useArtists";
import { findAlbumArtist } from "@/lib/album";
import { albumCardElementId } from "@/lib/card-element-id";
import { albumPath } from "@/lib/slug";
import type { ArtistWithMembersDto } from "@/api/artists";
import type { AlbumDto } from "@/types/types";

type DialogMusicProps = {
    /** Sizes the trigger to its place, e.g. `w-full` below the To-Watch column. */
    className?: string;
};

function whereItIs(album: AlbumDto) {
  if (album.status === "listening") {
    return "You are listening to it.";
  }
  if (album.status === "to-listen") {
    return "It is in To-Listen.";
  }
  return "You have listened to it.";
}

type AlreadySavedAlbumNoteProps = {
  album: AlbumDto | undefined;
  artists: ArtistWithMembersDto[];
  /** Closes the dialog and moves the focus to the album's card on this page. */
  onShowCard: () => void;
};

/**
 * Its page needs a saved artist; without one the album is usually still open, so its
 * card is on this page behind the dialog.
 */
function AlreadySavedAlbumNote({ album, artists, onShowCard }: AlreadySavedAlbumNoteProps) {
  if (!album) {
    return <AlreadySavedNote thing="album" />;
  }
  const artist = findAlbumArtist(album, artists);
  if (artist) {
    return (
      <AlreadySavedNote thing="album" to={albumPath(artist.name, album.releaseYear, album.id)}>
        {whereItIs(album)}
      </AlreadySavedNote>
    );
  }
  if (album.status === "listened") {
    return <AlreadySavedNote thing="album">{whereItIs(album)}</AlreadySavedNote>;
  }
  return <AlreadySavedNote thing="album" onShow={onShowCard}>{whereItIs(album)}</AlreadySavedNote>;
}

export function DialogMusic({ className }: DialogMusicProps) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState("");
  // Set by "Show album", so closing moves the focus to that card instead of back to "Add music".
  const [cardToFocus, setCardToFocus] = useState<number | null>(null);
  const createMutation = useCreateAlbum();
  const { data: albums = [] } = useAlbums();
  // Only to build the link; without artists the note just shows no "Go to album".
  const { data: artists = [] } = useArtists({ throwOnError: false });

  let alreadySaved: AlreadyAddedError | null = null;
  if (createMutation.error instanceof AlreadyAddedError) {
    alreadySaved = createMutation.error;
  }
  let errorMessage: string | undefined;
  if (createMutation.isError && !alreadySaved) {
    errorMessage = createMutation.error.message;
  }

  function finalFocus() {
    if (cardToFocus === null) {
      return true;
    }
    return document.getElementById(albumCardElementId(cardToFocus));
  }

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    createMutation.mutate({ url: link.trim() }, {
      onSuccess: () => {
        setLink("");
        setOpen(false);
      },
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        // An old error should not greet the next attempt.
        if (!nextOpen) createMutation.reset();
        if (nextOpen) setCardToFocus(null);
      }}
    >
      <DialogTrigger
        render={
                    <Button type="button" size="sm" className={className}>
                        <Plus aria-hidden="true" />
                        Add music
                    </Button>
                }
      />
      <DialogContent className="sm:max-w-lg" finalFocus={finalFocus}>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Add an album</DialogTitle>
            <DialogDescription>
              Paste a YouTube Music album link. Albums, EPs and singles work.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="music-link">Album link</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="music-link"
                name="link"
                type="text"
                inputMode="url"
                maxLength={2048}
                placeholder="https://music.youtube.com/playlist?list=..."
                required
                value={link}
                onChange={(event) => {
                  setLink(event.target.value);
                  // The note was about the old link.
                  if (alreadySaved) createMutation.reset();
                }}
              />
              <InputGroupAddon>
                <Link2 aria-hidden="true" />
              </InputGroupAddon>
            </InputGroup>
          </Field>
          <FieldError>{errorMessage}</FieldError>
          {alreadySaved && (
            <AlreadySavedAlbumNote
              album={albums.find((album) => album.id === alreadySaved.existingId)}
              artists={artists}
              onShowCard={() => {
                setCardToFocus(alreadySaved.existingId);
                setOpen(false);
              }}
            />
          )}
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
            <Button
              type="submit"
              className="font-semibold"
              disabled={createMutation.isPending || !link.trim()}
            >
              <PendingLabel pending={createMutation.isPending} label="Add album" pendingLabel="Loading album…" />
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
