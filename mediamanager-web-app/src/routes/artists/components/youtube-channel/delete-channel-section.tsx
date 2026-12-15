import type { YouTubeChannelDto } from "@/api/artists";
import { DeleteSection } from "@/components/common/delete-section";
import { useDeleteYouTubeChannel } from "@/hooks/useArtists";

type DeleteChannelSectionProps = {
    channel: YouTubeChannelDto;
    onDeleted: () => void;
};

/** "Delete channel" at the end of the edit dialog, like "Delete video". */
export function DeleteChannelSection({ channel, onDeleted }: DeleteChannelSectionProps) {
    const deleteMutation = useDeleteYouTubeChannel();

    async function deleteChannel() {
        // mutateAsync instead of mutate's onSuccess: the reload removes the channel, which unmounts
        // this dialog before mutate's callbacks would run, so the page would never leave.
        try {
            await deleteMutation.mutateAsync(channel.id);
        } catch {
            // The error is shown from deleteMutation.error.
            return;
        }
        onDeleted();
    }

    return (
        <DeleteSection
            thing="channel"
            description={`${channel.name} will be removed from this artist. Saved videos and releases stay.`}
            isPending={deleteMutation.isPending}
            error={deleteMutation.error?.message}
            onConfirm={deleteChannel}
        />
    );
}
