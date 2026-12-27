import { Video } from "lucide-react";
import { cn } from "cn";
import { EmptyState } from "@/components/common/empty-state";
import { StatusBoard, StatusSection, StatusSectionSkeleton } from "@/components/layout/status-board";
import {
    useDeleteVideo,
    useRefreshVideoMetadata,
    useUpdateVideoDetails,
    useVideos,
} from "@/hooks/useVideos";
import { VideoCard, VideoCardSkeleton } from "@/pages/video-card";
import type { VideoDto } from "@/types/types";
import { DialogLinkInline } from "./dialog-link-inline";
import { ToWatchVideoCard } from "./to-watch-video-card";

/**
 * Watching and To-Watch side by side. Watched videos are not listed here:
 * they move to their artist page. Archived ones are only kept for looking back (ADR 0034).
 */
export function VideoBoard() {
    const { data: videos = [], dataUpdatedAt, isPending } = useVideos();

    if (isPending) {
        return (
            <div role="status" aria-label="Loading videos">
                <StatusBoard
                    current={<StatusSectionSkeleton><VideoCardSkeleton /></StatusSectionSkeleton>}
                    queue={(
                        <StatusSectionSkeleton>
                            <div className="grid gap-3">
                                <VideoCardSkeleton />
                                <VideoCardSkeleton />
                            </div>
                        </StatusSectionSkeleton>
                    )}
                />
            </div>
        );
    }

    const watchingVideos = videos.filter((video) => video.status === "watching");
    const toWatchVideos = videos.filter((video) => video.status === "to-watch");

    // With nothing open at all, two empty columns would only repeat each other.
    if (watchingVideos.length === 0 && toWatchVideos.length === 0) {
        return (
            <EmptyState icon={Video} color="videos" title="No videos yet">
                <DialogLinkInline />
            </EmptyState>
        );
    }

    return (
        <StatusBoard
            current={
                <StatusSection title="Watching" count={watchingVideos.length}>
                    <WatchingList videos={watchingVideos} fetchedAt={dataUpdatedAt} />
                </StatusSection>
            }
            queue={
                <StatusSection title="To-Watch" count={toWatchVideos.length}>
                    <ToWatchList videos={toWatchVideos} fetchedAt={dataUpdatedAt} />
                </StatusSection>
            }
        />
    );
}

function WatchingList({ videos, fetchedAt }: { videos: VideoDto[]; fetchedAt: number }) {
    const deleteMutation = useDeleteVideo();
    const refreshMutation = useRefreshVideoMetadata();
    const updateDetailsMutation = useUpdateVideoDetails();

    if (videos.length === 0) {
        return <EmptyState icon={Video} color="videos" title="Not watching anything" />;
    }

    // Two cards side by side only from 2xl: next to the To-Watch column, smaller
    // screens would make each card narrower than on a phone.
    const hasTwoColumns = videos.length > 1;

    return (
        <div className={cn("grid gap-3", hasTwoColumns && "2xl:grid-cols-2")}>
            {videos.map((video) => (
                <VideoCard
                    key={video.id}
                    video={video}
                    fetchedAt={fetchedAt}
                    isDeleting={deleteMutation.isPending && deleteMutation.variables === video.id}
                    deleteError={deleteMutation.variables === video.id
                        ? deleteMutation.error?.message ?? null
                        : null}
                    isRefreshing={refreshMutation.isPending && refreshMutation.variables === video.id}
                    refreshError={refreshMutation.variables === video.id
                        ? refreshMutation.error?.message ?? null
                        : null}
                    isSavingDetails={updateDetailsMutation.isPending && updateDetailsMutation.variables?.id === video.id}
                    detailsError={updateDetailsMutation.variables?.id === video.id
                        ? updateDetailsMutation.error?.message ?? null
                        : null}
                    onOpenDelete={() => deleteMutation.reset()}
                    onDelete={() => deleteMutation.mutateAsync(video.id)}
                    onRefresh={() => refreshMutation.mutate(video.id)}
                    onSaveDetails={(details, onSuccess) => updateDetailsMutation.mutate(
                        { id: video.id, details },
                        { onSuccess },
                    )}
                />
            ))}
        </div>
    );
}

// New links always start as To-Watch, so "Add video" sits at the end of this column
// instead of taking a whole row above the page.
function ToWatchList({ videos, fetchedAt }: { videos: VideoDto[]; fetchedAt: number }) {
    let list = <EmptyState icon={Video} color="videos" title="No videos to watch yet" />;
    if (videos.length > 0) {
        list = (
            <div className="grid gap-3">
                {videos.map((video) => <ToWatchVideoCard key={video.id} video={video} fetchedAt={fetchedAt} />)}
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {list}
            <DialogLinkInline className="w-full" />
        </div>
    );
}
