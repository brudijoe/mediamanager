import { useState } from "react";
import { Video } from "lucide-react";
import type { NewVideoDto } from "@/api/new-videos";
import { EmptyState } from "@/components/common/empty-state";
import { RowList } from "@/components/common/row-list";
import { StatusSection, StatusSectionSkeleton } from "@/components/layout/status-board";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useNewVideos } from "@/hooks/useNewVideos";
import { useUrlParams } from "@/routes/artists/components/url-params";
import { NewVideoFilters } from "./components/new-video-filters";
import { NewVideoRow, type Decision } from "./components/new-video-row";

/** The channels of the videos, each one once, by name. */
function channelsOf(videos: NewVideoDto[]) {
    const names = new Map(videos.map((video) => [video.youtubeChannelId, video.channelName]));
    return [...names]
        .map(([id, name]) => ({ id, name }))
        .sort((first, second) => first.name.localeCompare(second.name));
}

function NewVideosSkeleton() {
    return (
        <div role="status" aria-label="Loading new videos">
            <StatusSectionSkeleton>
                <Card className="gap-0 p-2">
                    {[1, 2, 3].map((row) => (
                        <div key={row} className="flex items-center gap-3 p-2">
                            <Skeleton className="aspect-video w-24 shrink-0 sm:w-32" />
                            <div className="flex-1 space-y-2">
                                <Skeleton className="h-5 w-3/4" />
                                <Skeleton className="h-4 w-1/2" />
                            </div>
                        </div>
                    ))}
                </Card>
            </StatusSectionSkeleton>
        </div>
    );
}

function NewVideos() {
    const { data: newVideos = [], dataUpdatedAt, isPending } = useNewVideos();
    // In the URL, so "Back" keeps it, like the filters of the other pages.
    const { searchParams, setParam } = useUrlParams();
    // The backend no longer sends these videos. Their rows stay until the page is left.
    const [decided, setDecided] = useState<Array<{ video: NewVideoDto; decision: Decision }>>([]);

    if (isPending) {
        return <NewVideosSkeleton />;
    }

    function changeDecision(video: NewVideoDto, decision: Decision | null) {
        setDecided((current) => {
            const others = current.filter((item) => item.video.youtubeVideoId !== video.youtubeVideoId);
            return decision === null ? others : [...others, { video, decision }];
        });
    }

    const decisions = new Map(decided.map((item) => [item.video.youtubeVideoId, item.decision]));
    const openVideos = newVideos.filter((video) => !decisions.has(video.youtubeVideoId));
    // Newest first, as the backend sends them, so a decided video keeps its place.
    const videos = [...openVideos, ...decided.map((item) => item.video)]
        .sort((first, second) => second.publishedAt.localeCompare(first.publishedAt));

    const channels = channelsOf(videos);
    // An old link may name a channel without new videos; the menu could not switch it off.
    const channelId = channels.find((channel) => channel.id === searchParams.get("channel"))?.id ?? null;

    function matchesChannel(video: NewVideoDto) {
        return channelId === null || video.youtubeChannelId === channelId;
    }

    let content = <EmptyState icon={Video} color="videos" title="No new videos" />;
    if (videos.length > 0) {
        content = (
            <Card className="p-2">
                <RowList label="New videos">
                    {videos.filter(matchesChannel).map((video) => (
                        <NewVideoRow
                            key={video.youtubeVideoId}
                            video={video}
                            fetchedAt={dataUpdatedAt}
                            decision={decisions.get(video.youtubeVideoId) ?? null}
                            onDecisionChange={changeDecision}
                        />
                    ))}
                </RowList>
            </Card>
        );
    }

    return (
        <StatusSection
            title="New videos"
            count={openVideos.filter(matchesChannel).length}
            filters={channels.length > 1 && (
                <NewVideoFilters channels={channels} channelId={channelId} onChannelChange={(next) => setParam("channel", next)} />
            )}
        >
            {content}
        </StatusSection>
    );
}

/** "/": the start page with what is new on the subscribed channels (ADR 0053). */
export function OverviewPage() {
    return (
        <section className="space-y-3">
            {/* The logo leads here, and no link in the header names the page. */}
            <h1 className="sr-only">Overview</h1>
            <NewVideos />
        </section>
    );
}
