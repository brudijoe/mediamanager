import { useState, type ReactNode, type SubmitEvent } from "react";
import { Pencil, Plus } from "lucide-react";
import type { YouTubeChannelDto, YouTubeChannelInput } from "@/api/artists";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { displayYouTubeChannelUrl } from "@/lib/youtube-channel-url";
import { YOUTUBE_CHANNEL_TYPE_ITEMS, type YouTubeChannelType } from "@/lib/youtube-channel-type";

type YouTubeChannelSave = (artistId: number, input: YouTubeChannelInput, onSuccess: () => void) => void;

type YouTubeChannelFormDialogProps = {
    artistId: number;
    channel?: YouTubeChannelDto;
    isPending: boolean;
    error?: string;
    onSave: YouTubeChannelSave;
    /** "Delete channel" at the end of the edit dialog; only on the channel page. */
    deleteSection?: ReactNode;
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
    deleteSection,
}: YouTubeChannelFormDialogProps) {
    const [open, setOpen] = useState(false);
    const [url, setUrl] = useState(channel ? displayYouTubeChannelUrl(channel.url) : "");
    // Most channels an artist gets are its own, so a new one starts as "Official".
    const [type, setType] = useState<YouTubeChannelType>(channel?.type ?? "official");
    const urlId = `youtube-channel-url-${artistId}-${channel?.id ?? "new"}`;
    const typeId = `youtube-channel-type-${artistId}-${channel?.id ?? "new"}`;

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmedUrl = url.trim();
        if (!trimmedUrl) return;

        onSave(artistId, { url: trimmedUrl, type }, () => setOpen(false));
    }

    function openDialog() {
        setUrl(channel ? displayYouTubeChannelUrl(channel.url) : "");
        setType(channel?.type ?? "official");
        setOpen(true);
    }

    // The button names what happens, so it differs between adding and editing.
    let submitLabel = channel ? "Save channel" : "Add channel";
    if (isPending) submitLabel = channel ? "Saving…" : "Adding…";

    // Adding is the main action of the Channels tab, editing the one of the channel page.
    let trigger = (
        <Button type="button" size="sm" onClick={openDialog}>
            <Plus aria-hidden="true" />
            Add YouTube channel
        </Button>
    );
    if (channel) {
        trigger = (
            <Button type="button" size="sm" onClick={openDialog}>
                <Pencil aria-hidden="true" />
                Edit channel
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
                        <Field>
                            <FieldLabel htmlFor={typeId}>Type</FieldLabel>
                            <Select
                                items={YOUTUBE_CHANNEL_TYPE_ITEMS}
                                value={type}
                                onValueChange={(value) => setType(value as YouTubeChannelType)}
                            >
                                <SelectTrigger id={typeId} className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent alignItemWithTrigger={false}>
                                    <SelectGroup>
                                        <SelectLabel>Type</SelectLabel>
                                        {YOUTUBE_CHANNEL_TYPE_ITEMS.map((item) => (
                                            <SelectItem key={item.value} value={item.value}>
                                                {item.label}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </Field>
                        <FieldError>{error}</FieldError>
                        {deleteSection}
                        <DialogFooter>
                            <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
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
