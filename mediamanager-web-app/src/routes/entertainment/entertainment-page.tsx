import { Clapperboard, SearchX } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { SectionCardGridSkeleton } from "@/components/common/section-card";
import { Toolbar } from "@/components/layout/toolbar";
import { ToolbarSearch } from "@/components/layout/toolbar-search";
import { useEntertainmentChannels } from "@/hooks/useEntertainment";
import { useVideos } from "@/hooks/useVideos";
import { useSearchParam } from "@/routes/artists/components/search-param";
import { AddChannelDialog } from "./components/add-channel-dialog";
import { EntertainmentChannelList } from "./components/entertainment-channel-list";

/** "/entertainment": the channels outside "Artists", laid out like the artists page (ADR 0035). */
export function EntertainmentPage() {
    const { search, setSearch } = useSearchParam();
    const { data: channels = [], isPending: channelsPending } = useEntertainmentChannels();
    const { data: videos = [], isPending: videosPending } = useVideos();

    const normalizedSearch = search.trim().toLocaleLowerCase();
    const matchingChannels = channels.filter((channel) => channel.name.toLocaleLowerCase().includes(normalizedSearch));

    let content = <EntertainmentChannelList channels={matchingChannels} videos={videos} />;
    // Also waits for the videos: the cards are sorted by their rating and would jump.
    if (channelsPending || videosPending) {
        content = <SectionCardGridSkeleton label="Loading channels" />;
    } else if (channels.length === 0) {
        content = <EmptyState icon={Clapperboard} color="entertainment" title="No channels yet" />;
    } else if (matchingChannels.length === 0) {
        content = <EmptyState icon={SearchX} title="No channels match your search" />;
    }

    return (
        <section className="space-y-3">
            {/* The header navigation already shows the page name, so the heading is for screen readers only. */}
            <h1 className="sr-only">Entertainment</h1>
            <Toolbar action={<AddChannelDialog />}>
                <ToolbarSearch label="Search channels" value={search} onChange={setSearch} />
            </Toolbar>
            {content}
        </section>
    );
}
