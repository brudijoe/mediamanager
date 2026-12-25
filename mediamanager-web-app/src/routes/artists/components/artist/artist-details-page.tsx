import type { ReactNode } from "react";
import { Users } from "lucide-react";
import { useLocation, useNavigate, useOutletContext } from "react-router";
import type { ArtistDto, ArtistWithMembersDto } from "@/api/artists";
import { DetailRow, FactsCard } from "@/components/common/detail-card";
import { EditIconButton } from "@/components/common/edit-icon-button";
import { ProfilePicture } from "@/components/common/profile-picture";
import { Badge } from "@/components/ui/badge";
import { useAlbums } from "@/hooks/useAlbums";
import { useVideos } from "@/hooks/useVideos";
import { listenedAlbumsOf, songsOf } from "@/lib/album";
import { ARTIST_GENDER_ITEMS } from "@/lib/artist-gender";
import { ARTIST_TYPE_ITEMS } from "@/lib/artist-type";
import { contractEndLabel } from "@/lib/contract-end";
import { formatGermanDate } from "@/lib/format-date";
import { averageRating } from "@/lib/seen-videos";
import { artistPath, artistSearchPath, slugify } from "@/lib/slug";
import { officialChannelImageFile } from "@/lib/youtube-channel-type";
import { ArtistRatings } from "../artist-ratings";
import { DialogArtist } from "../dialog-artist";
import { VideoInsights } from "../videos/video-insights";
import { watchedVideosOf } from "../videos/watched-videos";
import { artistBreadcrumbParents } from "./artist-breadcrumb";
import { memberFact } from "./artist-facts";
import { ArtistSectionHeader } from "./artist-section-header";

/**
 * "/artists/:artist/details": the facts of the artist with "Edit artist", its keywords and the rewatched videos.
 * The artist page itself only shows tiles; the one with the name and picture leads here.
 */
// ArtistDetailLayout already handles a missing artist, so `artist` is always set here.
export function ArtistDetailsPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: videos = [], isPending } = useVideos();
    const { data: albums = [], isPending: albumsPending } = useAlbums();
    const location = useLocation();
    const navigate = useNavigate();

    // The URL is built from the name, so a rename would otherwise lead to "Artist not found".
    function followRenamedArtist(saved: ArtistDto) {
        if (slugify(saved.name) !== slugify(artist.name)) {
            navigate(artistPath(saved.name, "details") + location.search, { replace: true });
        }
    }

    const typeLabel = ARTIST_TYPE_ITEMS.find((item) => item.value === artist.type)?.label ?? artist.type;
    const genderLabel = ARTIST_GENDER_ITEMS.find((item) => item.value === artist.gender)?.label ?? artist.gender;
    const watchedVideos = watchedVideosOf(videos, artist.id);
    const videoRating = averageRating(watchedVideos);
    const musicRating = averageRating(songsOf(listenedAlbumsOf(albums, artist.id)));
    let ratings: ReactNode = <ArtistRatings videoRating={videoRating} musicRating={musicRating} />;
    if (isPending || albumsPending) {
        // Empty while loading, so "—" never flashes up.
        ratings = null;
    } else if (videoRating === null && musicRating === null) {
        ratings = "—";
    }
    const contractEnd = contractEndLabel(artist);
    let status = <Badge>Active</Badge>;
    if (artist.status === "disbanded") {
        status = <Badge variant="secondary">Disbanded</Badge>;
    }

    return (
        <div className="space-y-3">
            <ArtistSectionHeader parents={artistBreadcrumbParents(artist.name)} current="Details" title={`${artist.name} details`} />
            {/* One card below the other, as wide as the page, like on the System pages. */}
            {/* Keep the rows in step with countArtistDetails, which the artist's card shows. */}
            <FactsCard
                picture={<ProfilePicture imageFile={officialChannelImageFile(artist)} name={artist.name} placeholderIcon={Users} className="size-20" />}
                // Artists are never deleted (ADR 0003), so there is no trash icon.
                actions={<DialogArtist artist={artist} onSaved={followRenamedArtist} trigger={<EditIconButton thing="artist" />} />}
            >
                <DetailRow label="Rating">{ratings}</DetailRow>
                <DetailRow label="Debut">{artist.debutDate ? formatGermanDate(artist.debutDate) : "—"}</DetailRow>
                <DetailRow label="Type">{typeLabel}</DetailRow>
                <DetailRow label="Gender">{genderLabel}</DetailRow>
                <DetailRow label="Status">{status}</DetailRow>
                <DetailRow label="Members">{memberFact(artist)}</DetailRow>
                {contractEnd && <DetailRow label="Contract end">{contractEnd}</DetailRow>}
            </FactsCard>
            <VideoInsights
                name={artist.name}
                artistName={artist.name}
                videos={watchedVideos}
                isPending={isPending}
                searchPath={(keyword) => artistSearchPath(artist.name, "videos", keyword)}
            />
        </div>
    );
}
