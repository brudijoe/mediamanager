import type { ReactNode } from "react";
import { Navigate, useOutletContext, useSearchParams } from "react-router";
import { Music, Network, Sparkles, Tv, Users, Video } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { MetaLine } from "@/components/common/meta-line";
import { ProfilePicture } from "@/components/common/profile-picture";
import { RatingBadge } from "@/components/common/rating-badge";
import { useAlbums } from "@/hooks/useAlbums";
import { useArtists } from "@/hooks/useArtists";
import { useVideos } from "@/hooks/useVideos";
import { countLabel } from "@/lib/count-label";
import { listenedAlbumsOf, songsOf } from "@/lib/album";
import { averageRating } from "@/lib/seen-videos";
import { artistPath, artistSections, type ArtistSection } from "@/lib/slug";
import { officialChannelImageFile } from "@/lib/youtube-channel-type";
import { artistHighlightsOf } from "../highlights/highlight-with-video";
import { watchedVideosOf } from "../videos/watched-videos";
import { getRelatedArtists } from "../related/related-artists-data";
import { artistSectionLabels } from "./artist-breadcrumb";
import { countArtistDetails } from "./artist-facts";
import { ArtistSectionHeader } from "./artist-section-header";
import { SectionCard, SectionCardGrid } from "@/components/common/section-card";

/**
 * The section an old link with ?tab= asked for, or undefined. The channels tab used to be
 * called "youtube"; old bookmarks still open it.
 */
function sectionFromOldTab(tab: string | null): ArtistSection | undefined {
    if (tab === "youtube") {
        return "channels";
    }
    return artistSections.find((section) => section === tab);
}

/** Counts on the cards. Empty while videos or albums load, so a card never flashes a wrong 0. */
function useSectionMeta(artist: ArtistWithMembersDto) {
    const { data: videos } = useVideos();
    const { data: albums } = useAlbums();

    let videoMeta: ReactNode = "";
    let highlightMeta = "";
    if (videos) {
        // Same list as on the videos page: only watched videos (the rest stays on the Videos page).
        const watched = watchedVideosOf(videos, artist.id);
        const rating = averageRating(watched);
        videoMeta = (
            <MetaLine
                items={[
                    rating !== null && <RatingBadge key="rating" kind="videos" rating={rating} />,
                    countLabel(watched.length, "video", "videos"),
                ]}
            />
        );
        // Every highlight of the artist's videos, like the Highlights page: scenes are mostly marked while watching.
        highlightMeta = countLabel(artistHighlightsOf(videos, artist.id).length, "highlight", "highlights");
    }

    let musicMeta: ReactNode = "";
    if (albums) {
        const listened = listenedAlbumsOf(albums, artist.id);
        const rating = averageRating(songsOf(listened));
        musicMeta = (
            <MetaLine
                items={[
                    rating !== null && <RatingBadge key="rating" kind="music" rating={rating} />,
                    // One count like the other cards; the songs are on the music page.
                    countLabel(listened.length, "release", "releases"),
                ]}
            />
        );
    }

    const formerCount = artist.members.filter((member) => member.status === "former").length;
    let memberMeta = countLabel(artist.members.length, "member", "members");
    if (formerCount > 0) {
        memberMeta += ` · ${formerCount} former`;
    }

    return {
        videos: videoMeta,
        highlights: highlightMeta,
        music: musicMeta,
        channels: countLabel(artist.youtubeChannels.length, "channel", "channels"),
        members: memberMeta,
    };
}

/**
 * "/artists/:artist": one card per section, like the artist cards on the artists page. The first
 * one, with the artist's name and picture, opens the details. Each section has its own page, so the breadcrumb of a
 * video or album leads back to its list.
 */
// ArtistDetailLayout already handles a missing artist, so `artist` is always set here.
export function ArtistDetailPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const [searchParams] = useSearchParams();
    // Already cached by ArtistDetailLayout, so this does not load the artists again.
    const { data: allArtists = [] } = useArtists();
    const meta = useSectionMeta(artist);

    // Old links opened a tab with ?tab=music; the section now has its own page. Filters stay.
    const oldTabSection = sectionFromOldTab(searchParams.get("tab"));
    if (searchParams.has("tab")) {
        const rest = new URLSearchParams(searchParams);
        rest.delete("tab");
        const search = rest.size > 0 ? `?${rest}` : "";
        return <Navigate to={artistPath(artist.name, oldTabSection ?? "videos") + search} replace />;
    }

    // Most artists share no members with others, so the card only appears once it has content.
    const relatedCount = getRelatedArtists(artist, allArtists).length;

    return (
        <div className="space-y-3">
            <ArtistSectionHeader parents={[{ label: "Artists", to: "/artists" }]} current={artist.name} title={artist.name} />
            {/* The same grid as the artists page, so both look alike. */}
            <SectionCardGrid label={`${artist.name} sections`}>
                <SectionCard
                    // The link already says the name, so the picture is only decoration.
                    picture={<ProfilePicture imageFile={officialChannelImageFile(artist)} name={artist.name} placeholderIcon={Users} decorative className="size-12" />}
                    label={artist.name}
                    meta={countLabel(countArtistDetails(artist), "detail", "details")}
                    to={artistPath(artist.name, "details")}
                />
                <SectionCard icon={Video} color="videos" label={artistSectionLabels.videos} meta={meta.videos} to={artistPath(artist.name, "videos")} />
                <SectionCard icon={Sparkles} color="highlights" label={artistSectionLabels.highlights} meta={meta.highlights} to={artistPath(artist.name, "highlights")} />
                <SectionCard icon={Music} color="music" label={artistSectionLabels.music} meta={meta.music} to={artistPath(artist.name, "music")} />
                <SectionCard icon={Tv} color="channels" label={artistSectionLabels.channels} meta={meta.channels} to={artistPath(artist.name, "channels")} />
                <SectionCard icon={Users} color="members" label={artistSectionLabels.members} meta={meta.members} to={artistPath(artist.name, "members")} />
                {relatedCount > 0 && (
                    <SectionCard
                        icon={Network}
                        color="related"
                        label={artistSectionLabels.related}
                        meta={countLabel(relatedCount, "artist", "artists")}
                        to={artistPath(artist.name, "related")}
                    />
                )}
            </SectionCardGrid>
        </div>
    );
}
