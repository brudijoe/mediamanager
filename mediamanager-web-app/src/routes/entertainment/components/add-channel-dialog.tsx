import { useState, type SubmitEvent } from "react";
import { Link2 } from "lucide-react";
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
import { useCreateEntertainmentChannel } from "@/hooks/useEntertainment";
import { entertainmentChannelPath } from "@/lib/entertainment-paths";

/** "Add channel" with its dialog: only the link, everything else comes from YouTube. */
export function AddChannelDialog() {
    const [open, setOpen] = useState(false);
    const [url, setUrl] = useState("");
    const create = useCreateEntertainmentChannel();

    let alreadySavedPath: string | undefined;
    let errorMessage = create.error?.message;
    if (create.error instanceof AlreadyAddedError) {
        errorMessage = undefined;
        alreadySavedPath = entertainmentChannelPath(create.error.existingId);
    }

    function changeOpen(nextOpen: boolean) {
        setOpen(nextOpen);
        if (nextOpen) {
            setUrl("");
            create.reset();
        }
    }

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        create.mutate(url.trim(), { onSuccess: () => setOpen(false) });
    }

    return (
        <Dialog open={open} onOpenChange={changeOpen}>
            <DialogTrigger render={<AddButton label="Add channel" />} />
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleSubmit} className="grid gap-4">
                    <DialogHeader>
                        <DialogTitle>Add a YouTube channel</DialogTitle>
                        <DialogDescription>
                            Its saved videos appear here on their own; add new ones under Videos as before.
                        </DialogDescription>
                    </DialogHeader>
                    <Field>
                        <FieldLabel htmlFor="entertainment-channel-url">YouTube channel URL</FieldLabel>
                        <InputGroup>
                            <InputGroupInput
                                id="entertainment-channel-url"
                                type="text"
                                inputMode="url"
                                maxLength={2048}
                                placeholder="https://www.youtube.com/@channel"
                                required
                                value={url}
                                onChange={(event) => {
                                    setUrl(event.target.value);
                                    // The error or note was about the old link.
                                    if (create.isError) create.reset();
                                }}
                            />
                            <InputGroupAddon>
                                <Link2 aria-hidden="true" />
                            </InputGroupAddon>
                        </InputGroup>
                    </Field>
                    <FieldError>{errorMessage}</FieldError>
                    {alreadySavedPath && <AlreadySavedNote thing="channel" to={alreadySavedPath} />}
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                        <Button type="submit" disabled={create.isPending || !url.trim()}>
                            <PendingLabel pending={create.isPending} label="Add channel" pendingLabel="Adding…" />
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
