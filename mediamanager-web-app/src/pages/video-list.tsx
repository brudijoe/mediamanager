import { Video } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import {
    useDeleteVideo,
    useVideos,
    useRefreshVideoMetadata,
    useUpdateVideoDetails,
} from "@/hooks/useVideos";
import { VideoCard, VideoCardSkeleton } from "@/pages/video-card";

type VideoListProps = {
    // Watched videos are never listed here: they move to their artist page.
    filterStatus: "watching" | "to-watch";
}

export function VideoList({ filterStatus }: VideoListProps) {
    const { data: videos = [], dataUpdatedAt, isPending } = useVideos();
    const deleteMutation = useDeleteVideo();
    const refreshMutation = useRefreshVideoMetadata();
    const updateDetailsMutation = useUpdateVideoDetails();

    if (isPending) {
        return (
            <div className="grid gap-3 lg:grid-cols-2" role="status" aria-label="Loading videos">
                <VideoCardSkeleton />
                <VideoCardSkeleton />
            </div>
        );
    }

    const filteredVideos = videos.filter((video) => video.status === filterStatus);

    return (
        <section className="space-y-6">
            {filteredVideos.length === 0 ? (
                <EmptyState icon={Video} title="No videos yet" />
            ) : (
                <div className="grid gap-3 lg:grid-cols-2">
                    {filteredVideos.map((video) => (
                        <VideoCard
                            key={video.id}
                            video={video}
                            fetchedAt={dataUpdatedAt}
                            isDeleting={deleteMutation.isPending}
                            isRefreshing={refreshMutation.isPending && refreshMutation.variables === video.id}
                            refreshError={refreshMutation.variables === video.id
                                ? refreshMutation.error?.message ?? null
                                : null}
                            isSavingDetails={updateDetailsMutation.isPending && updateDetailsMutation.variables?.id === video.id}
                            detailsError={updateDetailsMutation.variables?.id === video.id
                                ? updateDetailsMutation.error?.message ?? null
                                : null}
                            onDelete={() => deleteMutation.mutate(video.id)}
                            onRefresh={() => refreshMutation.mutate(video.id)}
                            onSaveDetails={(details, onSuccess) => updateDetailsMutation.mutate(
                                { id: video.id, details },
                                { onSuccess },
                            )}
                        />
                    ))}
                </div>
            )}
        </section>
    );
}
