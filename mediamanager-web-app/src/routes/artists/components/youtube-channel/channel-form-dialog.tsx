import { useState, type SubmitEvent } from "react";
import { PendingLabel } from "@/components/common/pending-label";
import { Plus } from "lucide-react";
import { EditIconButton } from "@/components/common/edit-icon-button";
import { AlreadySavedNote } from "@/components/common/already-saved-note";
import { AlreadyAddedError } from "@/api/api-error";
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
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useArtists } from "@/hooks/useArtists";
import { VideoMemberGroup } from "@/pages/video-member-group";
import { channelPath } from "@/lib/channel-segment";
import { displayYouTubeChannelUrl, isYouTubeMusicUrl } from "@/lib/youtube-channel-url";
import { YOUTUBE_CHANNEL_TYPE_ITEMS, type YouTubeChannelType } from "@/lib/youtube-channel-type";

type YouTubeChannelSave = (artistId: number, input: YouTubeChannelInput, onSuccess: () => void) => void;

type YouTubeChannelFormDialogProps = {
    artistId: number;
    channel?: YouTubeChannelDto;
    isPending: boolean;
    /** The last save error; a duplicate shows a note that leads to the saved channel. */
    error?: Error | null;
    onSave: YouTubeChannelSave;
}

// The members keep the artist's order here: how many videos they are in says nothing about their channels.
const NO_VIDEO_COUNTS = new Map<number, number>();

/**
 * Dialog for creating or editing a YouTube channel link: its URL, its type and,
 * for a member channel, who runs it.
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
    // Most channels an artist gets are its own, so a new one starts as "Official".
    const [type, setType] = useState<YouTubeChannelType>(channel?.type ?? "official");
    const [memberIds, setMemberIds] = useState<number[]>(channel?.memberIds ?? []);
    const urlId = `youtube-channel-url-${artistId}-${channel?.id ?? "new"}`;
    const typeId = `youtube-channel-type-${artistId}-${channel?.id ?? "new"}`;
    // For the members to choose from, and for the link to a channel that is saved already.
    const { data: artists = [], isError: artistsFailed } = useArtists({ throwOnError: false });
    const artist = artists.find((item) => item.id === artistId);

    let alreadySavedPath: string | undefined;
    let errorMessage = error?.message;
    if (error instanceof AlreadyAddedError) {
        errorMessage = undefined;
        if (artist) {
            alreadySavedPath = channelPath(artist, error.existingId);
        }
    }

    function changeUrl(newUrl: string) {
        setUrl(newUrl);
        // Such a link can only be a music channel, so the user does not have to choose it.
        if (isYouTubeMusicUrl(newUrl)) {
            setType("music");
        }
    }

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmedUrl = url.trim();
        if (!trimmedUrl) return;

        // Members chosen before the type was changed only belong to a member channel.
        let savedMemberIds: number[] = [];
        if (type === "member") {
            savedMemberIds = memberIds;
        }
        onSave(artistId, { url: trimmedUrl, type, memberIds: savedMemberIds }, () => setOpen(false));
    }

    function openDialog() {
        setUrl(channel ? displayYouTubeChannelUrl(channel.url) : "");
        setType(channel?.type ?? "official");
        setMemberIds(channel?.memberIds ?? []);
        setOpen(true);
    }

    // The button names what happens, so it differs between adding and editing.
    const submitLabel = channel ? "Save channel" : "Add channel";
    const pendingLabel = channel ? "Saving…" : "Adding…";

    // Adding is the main action of the Channels tab; editing is the pencil in the card of the channel page.
    let trigger = (
        <Button type="button" onClick={openDialog}>
            <Plus aria-hidden="true" />
            Add YouTube channel
        </Button>
    );
    if (channel) {
        trigger = <EditIconButton thing="channel" onClick={openDialog} />;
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
                                onChange={(event) => changeUrl(event.target.value)}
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
                        {/* Optional: sometimes nobody knows yet who runs a channel. */}
                        {type === "member" && (
                            <FieldSet className="gap-3">
                                <FieldLegend variant="label">Members who run the channel</FieldLegend>
                                {artist && (
                                    <VideoMemberGroup
                                        artist={artist}
                                        showHeader={false}
                                        memberIds={memberIds}
                                        videoCountByMemberId={NO_VIDEO_COUNTS}
                                        onMemberIdsChange={setMemberIds}
                                    />
                                )}
                                <FieldError>{!artist && artistsFailed && "The members could not be loaded."}</FieldError>
                            </FieldSet>
                        )}
                        <FieldError>{errorMessage}</FieldError>
                        {error instanceof AlreadyAddedError && (
                            <AlreadySavedNote thing="channel" to={alreadySavedPath} />
                        )}
                        <DialogFooter>
                            <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                            <Button type="submit" disabled={isPending || !url.trim()}>
                                <PendingLabel pending={isPending} label={submitLabel} pendingLabel={pendingLabel} />
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
