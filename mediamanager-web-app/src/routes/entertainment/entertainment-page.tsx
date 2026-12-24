import { Clapperboard, SearchX } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { SectionCardGridSkeleton } from "@/components/common/section-card";
import { Toolbar } from "@/components/layout/toolbar";
import { ToolbarSearch } from "@/components/layout/toolbar-search";
import { useEntertainmentChannels } from "@/hooks/useEntertainment";
import { useVideos } from "@/hooks/useVideos";
import { isSeen } from "@/lib/seen-videos";
import { useSearchParam } from "@/routes/artists/components/search-param";
import { useUrlParams } from "@/routes/artists/components/url-params";
import { AddChannelDialog } from "./components/add-channel-dialog";
import { EntertainmentChannelList } from "./components/entertainment-channel-list";
import { TopicFilter } from "./components/topic-filter";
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
    const channelVideos = videos.filter((video) => video.entertainmentChannelId !== null && isSeen(video));
    const topics = topicsOf(channelVideos, topicNames);
    // An old link may name a topic that is gone; the menu could not switch it off.
    const topic = topics.find((name) => name === searchParams.get("topic")) ?? null;

    function matchesTopic(channelId: number) {
        return topic === null || channelVideos.some((video) =>
            video.entertainmentChannelId === channelId && video.keywords.includes(topic));
    }

    const normalizedSearch = search.trim().toLocaleLowerCase();
    const matchingChannels = channels.filter((channel) =>
        channel.name.toLocaleLowerCase().includes(normalizedSearch) && matchesTopic(channel.id));

    let content = <EntertainmentChannelList channels={matchingChannels} allChannels={channels} videos={videos} topicNames={topicNames} />;
    // Also waits for the videos: the cards are sorted by their rating and would jump.
    if (channelsPending || videosPending || topicsPending) {
        content = <SectionCardGridSkeleton label="Loading channels" />;
    } else if (channels.length === 0) {
        content = <EmptyState icon={Clapperboard} color="entertainment" title="No channels yet" />;
    } else if (matchingChannels.length === 0) {
        content = <EmptyState icon={SearchX} title={topic ? "No channels match your search and topic" : "No channels match your search"} />;
    }

    return (
        <section className="space-y-3">
            {/* The header navigation already shows the page name, so the heading is for screen readers only. */}
            <h1 className="sr-only">Entertainment</h1>
            <Toolbar
                action={<AddChannelDialog />}
                filters={topics.length > 0 && (
                    <TopicFilter topics={topics} value={topic} onValueChange={(next) => setParam("topic", next)} />
                )}
            >
                <ToolbarSearch label="Search channels" value={search} onChange={setSearch} />
            </Toolbar>
            {content}
        </section>
    );
}
