import { Clapperboard, SearchX } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { SectionCardGridSkeleton } from "@/components/common/section-card";
import { Toolbar } from "@/components/layout/toolbar";
import { ToolbarHeading } from "@/components/layout/toolbar-heading";
import { ToolbarSearch } from "@/components/layout/toolbar-search";
import { useEntertainmentChannels } from "@/hooks/useEntertainment";
import { useVideos } from "@/hooks/useVideos";
import { useSearchParam } from "@/routes/artists/components/search-param";
import { useUrlParams } from "@/routes/artists/components/url-params";
import { AddChannelDialog } from "./components/add-channel-dialog";
import { ChannelFilters } from "./components/channel-filters";
import { EntertainmentChannelList } from "./components/entertainment-channel-list";
import { topicsOf, useTopicNames } from "./topics";

/** "/entertainment": the channels outside "Artists", laid out like the artists page (ADR 0035). */
export function EntertainmentPage() {
    const { search, setSearch } = useSearchParam();
    // In the URL like the search, so "Back" from a channel keeps it.
    const { searchParams, setParam } = useUrlParams();
    const { data: channels = [], isPending: channelsPending } = useEntertainmentChannels();
    const { data: videos = [], isPending: videosPending } = useVideos();

    const { topicNames, isPending: topicsPending } = useTopicNames();

    // Like the cards: only what was seen says what a channel is about.
    const channelVideos = videos.filter((video) => video.entertainmentChannelId !== null && video.isSeen);
    const topics = topicsOf(channelVideos, topicNames).map((topic) => topic.name);
    // An old link may name a topic that is gone; the menu could not switch it off.
    const topic = topics.find((name) => name === searchParams.get("topic")) ?? null;

    // Like "Only disbanded" for artists: inactive channels stay hidden until asked for.
    const hasInactive = channels.some((channel) => channel.status === "inactive");
    // An old link may ask for inactive channels when there are none.
    const onlyInactive = hasInactive && searchParams.get("status") === "inactive";
    const shownStatus = onlyInactive ? "inactive" : "active";

    function matchesTopic(channelId: number) {
        return topic === null || channelVideos.some((video) =>
            video.entertainmentChannelId === channelId && video.keywords.includes(topic));
    }

    const normalizedSearch = search.trim().toLocaleLowerCase();
    const matchingChannels = channels.filter((channel) =>
        channel.name.toLocaleLowerCase().includes(normalizedSearch) && channel.status === shownStatus && matchesTopic(channel.id));

    let noMatchTitle = "No channels match the filters";
    if (normalizedSearch) {
        noMatchTitle = "No channels match your search and filters";
    }

    const isPending = channelsPending || videosPending || topicsPending;
    let content = <EntertainmentChannelList channels={matchingChannels} allChannels={channels} videos={videos} topicNames={topicNames} />;
    // Also waits for the videos: the cards are sorted by their rating and would jump.
    if (isPending) {
        content = <SectionCardGridSkeleton label="Loading channels" />;
    } else if (channels.length === 0) {
        content = <EmptyState icon={Clapperboard} color="entertainment" title="No channels yet" />;
    } else if (matchingChannels.length === 0) {
        content = <EmptyState icon={SearchX} title={noMatchTitle} />;
    }

    return (
        <section className="space-y-3">
            <Toolbar
                action={<AddChannelDialog />}
                filters={(topics.length > 0 || hasInactive) && (
                    <ChannelFilters
                        topics={topics}
                        topic={topic}
                        onTopicChange={(next) => setParam("topic", next)}
                        hasInactive={hasInactive}
                        onlyInactive={onlyInactive}
                        onOnlyInactiveChange={(next) => setParam("status", next ? "inactive" : null)}
                    />
                )}
            >
                <ToolbarSearch
                    heading={<ToolbarHeading as="h1" title="Entertainment" count={isPending ? undefined : matchingChannels.length} />}
                    label="Search channels" placeholder="Search"
                    value={search}
                    onChange={setSearch}
                />
            </Toolbar>
            {content}
        </section>
    );
}
