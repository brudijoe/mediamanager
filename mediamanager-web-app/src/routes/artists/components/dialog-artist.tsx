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
import { useCreateArtist } from "@/hooks/useArtists";
import type { ArtistInput } from "@/api/artists";

interface DialogArtistProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  renderTrigger?: (props: any) => React.ReactElement;
}

export function DialogArtist({ open: controlledOpen, onOpenChange, renderTrigger }: DialogArtistProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = isControlled ? onOpenChange! : setInternalOpen;

  const [name, setName] = useState("");
  const [genre, setGenre] = useState("");
  const [gender, setGender] = useState<ArtistInput['gender']>("mixed");
  const createMutation = useCreateArtist();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    createMutation.mutate(
      {
        name: name.trim(),
        genre: genre.trim() || null,
        gender,
      },
      {
        onSuccess: () => {
          setName("");
          setGenre("");
          setGender("mixed");
          setOpen(false);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {renderTrigger && <DialogTrigger render={renderTrigger({})} />}
      <DialogContent className="sm:max-w-xl">
        <form onSubmit={handleSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Add a new artist</DialogTitle>
            <DialogDescription>Create a new artist profile to organize videos.</DialogDescription>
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
            <Select value={gender} onValueChange={(value) => setGender(value as ArtistInput["gender"])}>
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
          <FieldError>
            {createMutation.isError ? createMutation.error.message : undefined}
          </FieldError>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
            <Button
              type="submit"
              className="font-semibold"
              disabled={createMutation.isPending || !name.trim()}
            >
              {createMutation.isPending ? "Creating…" : "Create artist"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}