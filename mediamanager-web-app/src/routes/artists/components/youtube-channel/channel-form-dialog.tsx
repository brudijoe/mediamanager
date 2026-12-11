import { useState, type SubmitEvent } from "react";
import { Pencil, Plus } from "lucide-react";
import type { YouTubeChannelDto, YouTubeChannelInput } from "@/api/artists";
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
import { displayYouTubeChannelUrl } from "@/lib/youtube-channel-url";

type YouTubeChannelSave = (artistId: number, input: YouTubeChannelInput, onSuccess: () => void) => void;

type YouTubeChannelFormDialogProps = {
    artistId: number;
    channel?: YouTubeChannelDto;
    isPending: boolean;
    error?: string;
    onSave: YouTubeChannelSave;
}

/**
 * Dialog for creating or editing a YouTube channel link.
 * Collects the channel URL and validates it.
 */
export function YouTubeChannelFormDialog({
    artistId,
    channel,
    isPending,
    error,
    onSave,
}: YouTubeChannelFormDialogProps) {
    const [open, setOpen] = useState(false);
    const [url, setUrl] = useState(channel ? displayYouTubeChannelUrl(channel.url) : "");
    const urlId = `youtube-channel-url-${artistId}-${channel?.id ?? "new"}`;

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmedUrl = url.trim();
        if (!trimmedUrl) return;

        onSave(artistId, { url: trimmedUrl }, () => setOpen(false));
    }

    function openDialog() {
        setUrl(channel ? displayYouTubeChannelUrl(channel.url) : "");
        setOpen(true);
    }

    // The button names what happens, so it differs between adding and editing.
    let submitLabel = channel ? "Save channel" : "Add channel";
    if (isPending) submitLabel = channel ? "Saving…" : "Adding…";

    // Editing sits inside a channel row, adding is the main action of the tab.
    let trigger = (
        <Button type="button" size="sm" onClick={openDialog}>
            <Plus aria-hidden="true" />
            Add YouTube channel
        </Button>
    );
    if (channel) {
        trigger = (
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Edit ${channel.name}`}
                title="Edit channel"
                onClick={openDialog}
            >
                <Pencil aria-hidden="true" />
            </Button>
        );
    }

    return (
        <>
            {trigger}
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-lg">
                    <form onSubmit={handleSubmit} className="grid gap-4">
                        <DialogHeader>
                            <DialogTitle>{channel ? `Edit ${channel.name}` : "Add a YouTube channel"}</DialogTitle>
                            <DialogDescription>
                                Add its YouTube channel URL. The name comes from YouTube when available; otherwise, the channel handle or ID from the URL is used.
                            </DialogDescription>
                        </DialogHeader>
                        <Field>
                            <FieldLabel htmlFor={urlId}>YouTube channel URL</FieldLabel>
                            <Input
                                id={urlId}
                                required
                                maxLength={2048}
                                placeholder="https://www.youtube.com/@channel"
                                value={url}
                                onChange={(event) => setUrl(event.target.value)}
                            />
                        </Field>
                        <FieldError>{error}</FieldError>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isPending || !url.trim()}>
                                {submitLabel}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
