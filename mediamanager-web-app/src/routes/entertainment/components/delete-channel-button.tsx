import type { EntertainmentChannelDto } from "@/api/entertainment";
import { DeleteIconButton } from "@/components/common/delete-icon-button";
import { useDeleteEntertainmentChannel } from "@/hooks/useEntertainment";

type DeleteChannelButtonProps = {
    channel: EntertainmentChannelDto;
    onDeleted: () => void;
};

/** Trash icon on the channel's page. The videos stay saved. */
export function DeleteChannelButton({ channel, onDeleted }: DeleteChannelButtonProps) {
    const deleteMutation = useDeleteEntertainmentChannel();

    async function deleteChannel() {
        // mutateAsync, because the reload unmounts this page before mutate's callbacks would run.
        await deleteMutation.mutateAsync(channel.id);
        onDeleted();
    }

    return (
        <DeleteIconButton
            thing="channel"
            description={`${channel.name} will be removed from Entertainment. Its videos and their ratings stay saved and are back when you add the channel again.`}
            isPending={deleteMutation.isPending}
            error={deleteMutation.error?.message}
            onOpen={() => deleteMutation.reset()}
            onConfirm={deleteChannel}
            inHeader
        />
    );
}
