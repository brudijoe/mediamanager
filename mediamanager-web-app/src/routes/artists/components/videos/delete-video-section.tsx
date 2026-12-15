import { DeleteSection } from "@/components/common/delete-section";
import { useDeleteVideo } from "@/hooks/useVideos";
import type { VideoDto } from "@/types/types";

type DeleteVideoSectionProps = {
    video: Pick<VideoDto, "id" | "title" | "url">;
    onDeleted: () => void;
};

/** "Delete video" at the end of the edit dialog, like "Delete album". */
export function DeleteVideoSection({ video, onDeleted }: DeleteVideoSectionProps) {
    const deleteMutation = useDeleteVideo();

    async function deleteVideo() {
        // mutateAsync instead of mutate's onSuccess: the reload removes the video, which unmounts
        // this dialog before mutate's callbacks would run, so the page would never leave.
        try {
            await deleteMutation.mutateAsync(video.id);
        } catch {
            // The error is shown from deleteMutation.error.
            return;
        }
        onDeleted();
    }

    return (
        <DeleteSection
            thing="video"
            description={`${video.title || video.url} will be removed from this artist and your saved videos.`}
            isPending={deleteMutation.isPending}
            error={deleteMutation.error?.message}
            onConfirm={deleteVideo}
        />
    );
}
