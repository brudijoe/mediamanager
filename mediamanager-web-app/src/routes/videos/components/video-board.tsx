import { Video } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { OwnerName } from "@/components/common/owner-name";
import { TitledCard } from "@/components/common/row-list";
import { StatusBoard, StatusSection, StatusSectionSkeleton } from "@/components/layout/status-board";
import { useVideos } from "@/hooks/useVideos";
import { groupByArtist, videoOwner } from "@/lib/artist-groups";
import { countLabel } from "@/lib/count-label";
import { VideoCardSkeleton } from "@/pages/video-card";
import type { VideoDto } from "@/types/types";
import { DialogLinkInline } from "./dialog-link-inline";
import { ToWatchVideoCard } from "./to-watch-video-card";
import { WatchingList } from "./watching-list";

/**
 * Watching and To-Watch side by side, each with one card per artist (ADR 0056). Watched videos are not listed here:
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

// New links always start as To-Watch, so "Add video" sits at the end of this column
// instead of taking a whole row above the page.
function ToWatchList({ videos, fetchedAt }: { videos: VideoDto[]; fetchedAt: number }) {
    let list = <EmptyState icon={Video} color="videos" title="No videos to watch yet" />;
    if (videos.length > 0) {
        list = (
            <div className="grid gap-3">
                {groupByArtist(videos, videoOwner).map(({ key, owner, items }) => (
                    <TitledCard key={key} title={<OwnerName owner={owner} />} meta={countLabel(items.length, "video", "videos")}>
                        {items.map((video) => <ToWatchVideoCard key={video.id} video={video} fetchedAt={fetchedAt} />)}
                    </TitledCard>
                ))}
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
