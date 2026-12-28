import type { YouTubeChannelDto } from "@/api/artists";
import { DeleteIconButton } from "@/components/common/delete-icon-button";
import { useDeleteYouTubeChannel } from "@/hooks/useArtists";

type DeleteChannelButtonProps = {
    channel: YouTubeChannelDto;
    onDeleted: () => void;
};

/** Trash icon on the channel page, next to "Edit channel". */
export function DeleteChannelButton({ channel, onDeleted }: DeleteChannelButtonProps) {
    const deleteMutation = useDeleteYouTubeChannel();

    async function deleteChannel() {
        // mutateAsync instead of mutate's onSuccess: the reload removes the channel, which unmounts
        // this page before mutate's callbacks would run, so the page would never leave.
        await deleteMutation.mutateAsync(channel.id);
        onDeleted();
    }

    return (
        <DeleteIconButton
            thing="channel"
            description={`${channel.name} will be removed from this artist. Saved videos and releases stay.`}
            isPending={deleteMutation.isPending}
            error={deleteMutation.error?.message}
            onOpen={() => deleteMutation.reset()}
            onConfirm={deleteChannel}
            inHeader
        />
    );
}
