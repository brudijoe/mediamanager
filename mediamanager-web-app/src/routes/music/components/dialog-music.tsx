import { useState } from "react";
import { Link2, Plus } from "lucide-react";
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
import { useCreateAlbum } from "@/hooks/useAlbums";

export function DialogMusic() {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState("");
  const createMutation = useCreateAlbum();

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
      }}
    >
      <DialogTrigger
        render={
          <Button size="sm">
            <Plus aria-hidden="true" />
            Add music
          </Button>
        }
      />
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Add an album</DialogTitle>
            <DialogDescription>
              Paste a YouTube Music album link. Albums, EPs and singles work.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="music-link">Album link</FieldLabel>
            <div className="relative">
              <Link2
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="music-link"
                name="link"
                type="text"
                inputMode="url"
                className="h-11 bg-background/60 pl-10"
                placeholder="https://music.youtube.com/playlist?list=..."
                required
                value={link}
                onChange={(event) => setLink(event.target.value)}
              />
            </div>
          </Field>
          <FieldError>{createMutation.isError ? createMutation.error.message : undefined}</FieldError>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
            <Button
              type="submit"
              className="font-semibold"
              disabled={createMutation.isPending || !link.trim()}
            >
              {createMutation.isPending ? "Loading album…" : "Add album"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
