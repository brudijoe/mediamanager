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
import { Link2 } from "lucide-react";
import { useState } from "react";

type DialogEntertainmentProps = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  renderTrigger?: (props: React.ComponentProps<"button">) => React.ReactElement;
}

export function DialogEntertainment({ open: controlledOpen, onOpenChange, renderTrigger }: DialogEntertainmentProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = isControlled ? onOpenChange! : setInternalOpen;

  const [link, setLink] = useState("");

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    // TODO: Implement entertainment creation logic
    setLink("");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {/* Forward the trigger props, otherwise Base UI's click handler is lost and the dialog never opens. */}
      <DialogTrigger render={renderTrigger ?? <Button>Add entertainment</Button>} />
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Add entertainment</DialogTitle>
            <DialogDescription>
              Add an entertainment link or resource.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="entertainment-link">URL or Link</FieldLabel>
            <div className="relative">
              <Link2
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="entertainment-link"
                name="link"
                type="text"
                inputMode="url"
                className="h-11 bg-background/60 pl-10"
                placeholder="https://..."
                required
                value={link}
                onChange={(event) => setLink(event.target.value)}
              />
            </div>
          </Field>
          <FieldError></FieldError>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
            <Button
              type="submit"
              className="font-semibold"
              disabled={!link.trim()}
            >
              Add entertainment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
