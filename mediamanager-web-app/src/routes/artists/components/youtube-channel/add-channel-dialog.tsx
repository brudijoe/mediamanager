import { useCreateYouTubeChannel } from "@/hooks/useArtists";
import { YouTubeChannelFormDialog } from "./channel-form-dialog";

/**
 * "Add YouTube channel" button with its dialog, already connected to the API.
 * Used on the channels tab and in the release import, which needs a channel first.
 */
export function AddYouTubeChannelDialog({ artistId }: { artistId: number }) {
    const create = useCreateYouTubeChannel();

    return (
        <YouTubeChannelFormDialog
            artistId={artistId}
            isPending={create.isPending}
            error={create.error?.message}
            onSave={(id, input, onSuccess) => create.mutate({ artistId: id, ...input }, { onSuccess })}
        />
    );
}
