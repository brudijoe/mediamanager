import { Video } from "lucide-react";
import { cn } from "cn";
import { EmptyState } from "@/components/common/empty-state";
import { OwnerName } from "@/components/common/owner-name";
import { TitledCard } from "@/components/common/row-list";
import { useDeleteVideo, useRefreshVideoMetadata, useUpdateVideoDetails } from "@/hooks/useVideos";
import { groupByArtist, videoOwner } from "@/lib/artist-groups";
import { countLabel } from "@/lib/count-label";
import { VideoCard } from "@/pages/video-card";
import type { VideoDto } from "@/types/types";
import { fillsRow } from "./fills-row";

type WatchingListProps = {
    videos: VideoDto[];
    fetchedAt: number;
};

/**
 * One card per artist with the videos being watched. Two videos side by side only from 2xl: next to
 * the To-Watch column, smaller screens would make each one narrower than on a phone. What has no
 * neighbour takes the whole row, so no gap is left.
 */
export function WatchingList({ videos, fetchedAt }: WatchingListProps) {
    const deleteMutation = useDeleteVideo();
    const refreshMutation = useRefreshVideoMetadata();
    const updateDetailsMutation = useUpdateVideoDetails();

    if (videos.length === 0) {
        return <EmptyState icon={Video} color="videos" title="Not watching anything" />;
    }

    function renderVideo(video: VideoDto) {
        return (
            <VideoCard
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
        );
    }

    const groups = groupByArtist(videos, videoOwner);
    const wideGroups = fillsRow(groups.map((group) => group.items.length));

    return (
        <div className="grid gap-3 2xl:grid-cols-2">
            {groups.map(({ key, owner, items }, groupIndex) => {
                const wideVideos = fillsRow(items.map(() => 1));
                return (
                    <div key={key} className={cn("grid min-w-0", wideGroups[groupIndex] && "2xl:col-span-2")}>
                        <TitledCard title={<OwnerName owner={owner} />} meta={countLabel(items.length, "video", "videos")}>
                            <div className={cn("grid", items.length > 1 && "2xl:grid-cols-2")}>
                                {items.map((video, index) => (
                                    <div key={video.id} className={cn("min-w-0", items.length > 1 && wideVideos[index] && "2xl:col-span-2")}>
                                        {renderVideo(video)}
                                    </div>
                                ))}
                            </div>
                        </TitledCard>
                    </div>
                );
            })}
        </div>
    );
}
