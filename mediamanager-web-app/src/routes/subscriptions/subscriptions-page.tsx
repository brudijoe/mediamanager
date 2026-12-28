import { useState } from "react";
import { SearchX, Tv } from "lucide-react";
import type { SubscribableChannelDto } from "@/api/subscriptions";
import { EmptyState } from "@/components/common/empty-state";
import { SectionCardGrid, SectionCardGridSkeleton } from "@/components/common/section-card";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { StatusSection, StatusSectionSkeleton } from "@/components/layout/status-board";
import { Toolbar } from "@/components/layout/toolbar";
import { ToolbarHeading } from "@/components/layout/toolbar-heading";
import { ToolbarSearch } from "@/components/layout/toolbar-search";
import { useSubscribableChannels } from "@/hooks/useSubscriptions";
import { useSearchParam } from "@/routes/artists/components/search-param";
import { useUrlParams } from "@/routes/artists/components/url-params";
import { groupByArtist, searchArtists, searchChannels } from "./artist-groups";
import { ArtistChannelsCard } from "./components/artist-channels-card";
import { ChannelCard } from "./components/channel-card";
import { SubscriptionFilters } from "./components/subscription-filters";
import { SECTIONS } from "./sections";

/** The channels one of which was already subscribed to when the page was opened come first. */
function subscribedFirst<T>(items: T[], channelsOf: (item: T) => SubscribableChannelDto[], firstIds: Set<string>): T[] {
    function isFirst(item: T) {
        return channelsOf(item).some((channel) => firstIds.has(channel.youtubeChannelId));
    }
    return [...items.filter(isFirst), ...items.filter((item) => !isFirst(item))];
}

function ChannelSections({ channels }: { channels: SubscribableChannelDto[] }) {
    const { search, setSearch } = useSearchParam();
    // In the URL like the search, so "Back" from a channel keeps it.
    const { searchParams, setParam } = useUrlParams();
    // Which ones come first is decided once: after a click on a bell everything keeps its place until
    // the page is left. Otherwise the cards move, and the next click hits the wrong bell.
    const [firstIds] = useState(() => new Set(
        channels.filter((channel) => channel.subscription !== null).map((channel) => channel.youtubeChannelId),
    ));

    if (channels.length === 0) {
        return <EmptyState icon={Tv} color="channels" title="No channels yet" description="Channels saved for an artist or in Entertainment appear here." />;
    }

    const allArtists = subscribedFirst(groupByArtist(channels), (group) => group.channels.map((item) => item.channel), firstIds);
    const allEntertainment = subscribedFirst(
        channels.filter((channel) => channel.artists.length === 0),
        (channel) => [channel],
        firstIds,
    );

    // With channels in only one section there is nothing to choose, and an old link could not be switched off.
    const hasSeveralSections = allArtists.length > 0 && allEntertainment.length > 0;
    let section = null;
    if (hasSeveralSections) {
        section = SECTIONS.find((item) => item.value === searchParams.get("section"))?.value ?? null;
    }
    const artists = section === "entertainment" ? [] : searchArtists(allArtists, search);
    const entertainment = section === "artists" ? [] : searchChannels(allEntertainment, search);

    const artistList = (
        // Columns instead of a grid: each card moves up to the one above it, so an artist with many
        // channels leaves no gaps beside it. The order goes down each column.
        <ul aria-label="Artists" className="-mb-3 columns-1 gap-3 sm:columns-2 lg:columns-3">
            {artists.map((group) => (
                // The gap is padding: columns have none from top to bottom, and drop a margin at their
                // end. The list's -mb-3 takes away the last one.
                <li key={group.artistId} className="pb-3 break-inside-avoid"><ArtistChannelsCard group={group} /></li>
            ))}
        </ul>
    );
    const entertainmentList = (
        <SectionCardGrid label="Entertainment">
            {entertainment.map((channel) => <ChannelCard key={channel.youtubeChannelId} channel={channel} />)}
        </SectionCardGrid>
    );

    // The first section shares its heading's row with the search and "Filters"; the other one follows below.
    let title = "Artists";
    let count = artists.length;
    let content = artistList;
    if (artists.length === 0 && entertainment.length === 0) {
        title = "Channels";
        content = <EmptyState icon={SearchX} title={section === null ? "No channels match your search" : "No channels match your search and filters"} />;
    } else if (artists.length === 0) {
        title = "Entertainment";
        count = entertainment.length;
        content = entertainmentList;
    }

    return (
        <div className="space-y-6">
            <div className="space-y-3">
                <Toolbar
                    filters={hasSeveralSections && (
                        <SubscriptionFilters section={section} onSectionChange={(next) => setParam("section", next)} />
                    )}
                >
                    <ToolbarSearch
                        heading={<ToolbarHeading as="h2" title={title} count={count} />}
                        label="Search artists and channels" placeholder="Search"
                        value={search}
                        onChange={setSearch}
                    />
                </Toolbar>
                {content}
            </div>
            {artists.length > 0 && entertainment.length > 0 && (
                <StatusSection title="Entertainment" count={entertainment.length}>{entertainmentList}</StatusSection>
            )}
        </div>
    );
}

/** "/subscriptions": every saved channel, those of artists below their artist, the subscribed ones first; the bell subscribes (ADR 0053). */
export function SubscriptionsPage() {
    const { data: channels = [], isPending } = useSubscribableChannels();

    return (
        <section className="space-y-3">
            {/* One wrapper, so space-y-3 adds no gap for the hidden title. */}
            <div>
                <h1 className="sr-only">Subscriptions</h1>
                <DetailBreadcrumb parents={[{ label: "Overview", to: "/" }]} current="Subscriptions" />
            </div>
            {isPending ? <StatusSectionSkeleton><SectionCardGridSkeleton label="Loading channels" /></StatusSectionSkeleton> : <ChannelSections channels={channels} />}
        </section>
    );
}
