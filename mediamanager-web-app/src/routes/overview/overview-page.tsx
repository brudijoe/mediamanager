import { Bell, Video } from "lucide-react";
import { Link } from "react-router";
import { cn } from "cn";
import type { NewVideoDto } from "@/api/new-videos";
import { EmptyState } from "@/components/common/empty-state";
import { RowListCard } from "@/components/common/row-list";
import { StatusSection, StatusSectionSkeleton } from "@/components/layout/status-board";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useNewVideos } from "@/hooks/useNewVideos";
import { useSubscribableChannels } from "@/hooks/useSubscriptions";
import { subscribedChannelPath } from "@/lib/channel-segment";
import { compareNames } from "@/lib/compare-names";
import { countLabel } from "@/lib/count-label";
import { useUrlParams } from "@/routes/artists/components/url-params";
import { GroupTitle } from "./components/group-title";
import { NewVideoFilters } from "./components/new-video-filters";
import { NewVideoRow } from "./components/new-video-row";
import { useDecisions } from "./use-decisions";
import { groupByArtist } from "./video-groups";

/** The channels of the videos, each one once, by name. */
function channelsOf(videos: NewVideoDto[]) {
    const names = new Map(videos.map((video) => [video.youtubeChannelId, video.channelName]));
    return [...names]
        .map(([id, name]) => ({ id, name }))
        .sort((first, second) => compareNames(first.name, second.name));
}

/** Nothing new, or nothing subscribed yet: then it leads to the channels. */
function NoNewVideos() {
    const { data: channels, isPending } = useSubscribableChannels();

    if (isPending) {
        return <Skeleton role="status" aria-label="Loading subscriptions" className="h-48 rounded-xl" />;
    }
    if (channels?.some((channel) => channel.subscription !== null)) {
        return <EmptyState icon={Video} color="videos" title="No new videos" />;
    }
    return (
        <EmptyState icon={Bell} color="channels" title="No subscriptions yet">
            <Link to="/subscriptions" className={buttonVariants()}>Choose channels</Link>
        </EmptyState>
    );
}

function NewVideos() {
    const { data: newVideos = [], dataUpdatedAt, isPending } = useNewVideos();
    // In the URL, so "Back" keeps it, like the filters of the other pages.
    const { searchParams, setParam } = useUrlParams();
    const { videos, decisions, changeDecision } = useDecisions(newVideos);

    if (isPending) {
        return (
            <div role="status" aria-label="Loading new videos">
                <StatusSectionSkeleton><Skeleton className="h-40 rounded-xl" /></StatusSectionSkeleton>
            </div>
        );
    }

    const channels = channelsOf(videos);
    // An old link may name a channel without new videos; the menu could not switch it off.
    const channelId = channels.find((channel) => channel.id === searchParams.get("channel"))?.id ?? null;

    function matchesChannel(video: NewVideoDto) {
        return channelId === null || video.youtubeChannelId === channelId;
    }

    function countOpen(countedVideos: NewVideoDto[]) {
        return countedVideos.filter((video) => !decisions.has(video.youtubeVideoId)).length;
    }

    const shownVideos = videos.filter(matchesChannel);

    const action = (
        <Link to="/subscriptions" title="Subscriptions" className={cn(buttonVariants({ variant: "outline" }), "w-8 px-0 sm:w-auto sm:px-2.5")}>
            <Bell aria-hidden="true" />
            {/* Only the bell on phones, like AddButton: the text would wrap below the heading. */}
            <span className="sr-only sm:not-sr-only">Subscriptions</span>
        </Link>
    );

    const filters = channels.length > 1 && (
        <NewVideoFilters channels={channels} channelId={channelId} onChannelChange={(next) => setParam("channel", next)} />
    );

    return (
        <StatusSection title="New videos" count={countOpen(shownVideos)} action={action} filters={filters}>
            {videos.length === 0 && <NoNewVideos />}
            {groupByArtist(shownVideos).map((group) => (
                <RowListCard
                    key={group.key}
                    title={<GroupTitle group={group} />}
                    meta={countLabel(countOpen(group.videos), "video", "videos")}
                    label={`New videos of ${group.name}`}
                >
                    {group.videos.map((video) => (
                        <NewVideoRow
                            key={video.youtubeVideoId}
                            video={video}
                            fetchedAt={dataUpdatedAt}
                            // Its subscription is the same at each of its artists.
                            channelPath={subscribedChannelPath(video.channelName, video.artists[0]?.name)}
                            decision={decisions.get(video.youtubeVideoId) ?? null}
                            onDecisionChange={(decision) => changeDecision(video, decision)}
                        />
                    ))}
                </RowListCard>
            ))}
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
