import { Navigate, useOutletContext } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { useArtists } from "@/hooks/useArtists";
import { artistPath } from "@/lib/slug";
import { MemberFilters } from "../members/member-filters";
import { useOnlyFormerParam } from "../members/member-filter-params";
import { MemberList } from "../members/member-list";
import { RelatedArtists } from "../related/related-artists";
import { getRelatedArtists } from "../related/related-artists-data";
import { AddYouTubeChannelDialog } from "../youtube-channel/add-channel-dialog";
import { ChannelList } from "../youtube-channel/channel-list";
import { artistBreadcrumbParents } from "./artist-breadcrumb";
import { ArtistSectionHeader } from "./artist-section-header";

/** "/artists/:artist/channels": the artist's YouTube channels, with "Add YouTube channel". */
export function ArtistChannelsPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();

    return (
        <div className="space-y-3">
            <ArtistSectionHeader
                parents={artistBreadcrumbParents(artist.name)}
                current="Channels"
                title={`${artist.name} channels`}
                action={<AddYouTubeChannelDialog artistId={artist.id} />}
            />
            <ChannelList
                artistName={artist.name}
                channels={artist.youtubeChannels}
                listLabel={`${artist.name} channels`}
            />
        </div>
    );
}

/** "/artists/:artist/members": the active members, or only the former ones (chosen in "Filters"). */
export function ArtistMembersPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    // Like "Only disbanded" on the artists page: former members stay hidden until asked for.
    const { onlyFormer: onlyFormerChosen } = useOnlyFormerParam();
    const hasFormer = artist.members.some((member) => member.status === "former");
    // An old link may ask for former members of an artist that has none.
    const onlyFormer = onlyFormerChosen && hasFormer;

    return (
        <div className="space-y-3">
            <ArtistSectionHeader
                parents={artistBreadcrumbParents(artist.name)}
                current="Members"
                title={`${artist.name} members`}
                // Without former members the filter would only lead to an empty list.
                filters={hasFormer ? <MemberFilters /> : undefined}
            />
            <MemberList artist={artist} showFormer={onlyFormer} />
        </div>
    );
}

/** "/artists/:artist/related": artists that share members with this one. */
export function ArtistRelatedPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    // Already cached by ArtistDetailLayout, so this does not load the artists again.
    const { data: allArtists = [] } = useArtists();

    // The artist page only shows this tile when there are related artists, so an old link leads back there.
    if (getRelatedArtists(artist, allArtists).length === 0) {
        return <Navigate to={artistPath(artist.name)} replace />;
    }

    return (
        <div className="space-y-3">
            <ArtistSectionHeader
                parents={artistBreadcrumbParents(artist.name)}
                current="Related"
                title={`${artist.name} related artists`}
            />
            <RelatedArtists artist={artist} allArtists={allArtists} />
        </div>
    );
}
