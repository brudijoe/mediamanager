import { DeleteIconButton } from "@/components/common/delete-icon-button";
import { useDeleteVideo } from "@/hooks/useVideos";
import type { VideoDto } from "@/types/types";

type DeleteArtistVideoButtonProps = {
    video: Pick<VideoDto, "id" | "title" | "url">;
    onDeleted: () => void;
};

/** Trash icon on the video page, next to "Edit video". */
export function DeleteArtistVideoButton({ video, onDeleted }: DeleteArtistVideoButtonProps) {
    const deleteMutation = useDeleteVideo();

    async function deleteVideo() {
        // mutateAsync instead of mutate's onSuccess: the reload removes the video, which unmounts
        // this page before mutate's callbacks would run, so the page would never leave.
        await deleteMutation.mutateAsync(video.id);
        onDeleted();
    }

    return (
        <DeleteIconButton
            thing="video"
            description={`${video.title || video.url} will be removed from this artist and your saved videos.`}
            isPending={deleteMutation.isPending}
            error={deleteMutation.error?.message}
            onOpen={() => deleteMutation.reset()}
            onConfirm={deleteVideo}
        />
    );
}
