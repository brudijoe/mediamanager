import { useOutletContext, useParams } from "react-router";
import { CircleAlert, Music, SearchX } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { EmptyState } from "@/components/common/empty-state";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAlbums } from "@/hooks/useAlbums";
import { filterAlbumsByType, groupAlbumsByYear, listenedAlbumsOf } from "@/lib/album";
import { matchesRatingFilter } from "@/lib/rating";
import { artistBreadcrumbParents, artistSectionParents } from "../artist/artist-breadcrumb";
import { ArtistSectionHeader } from "../artist/artist-section-header";
import { ArtistReleases, ReleaseList } from "./artist-releases";
import { ArtistSongs } from "./artist-songs";
import { ImportReleasesDialog } from "./import-releases-dialog";
import { MusicFilters } from "./music-filters";
import { useMusicFilterParams } from "./music-filter-params";

function ArtistMusicSkeleton() {
    return (
        <div className="space-y-3" role="status" aria-label="Loading music">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
        </div>
    );
}

/**
 * "/artists/:artist/music": the listened releases (all in one box, then a link per year),
 * or the best songs. Which of the two is shown is chosen in "Filters".
 * Albums that are still being listened to stay on the Music page.
 */
export function ArtistMusicPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: albums = [], isPending } = useAlbums();
    const { view, visibleTypes, minRating, releaseRating } = useMusicFilterParams();

    const artistAlbums = listenedAlbumsOf(albums, artist.id);
    const filteredAlbums = filterAlbumsByType(artistAlbums, visibleTypes);
    // The release rating only applies to the releases; the songs have their own rating filter.
    const shownReleases = filteredAlbums.filter((album) => matchesRatingFilter(album.rating, releaseRating));

    let content;
    if (isPending) {
        content = <ArtistMusicSkeleton />;
    } else if (artistAlbums.length === 0) {
        content = <EmptyState icon={Music} title={`No listened releases of ${artist.name} yet`} />;
    } else if (filteredAlbums.length === 0) {
        content = <EmptyState icon={SearchX} title="No releases match the filters" />;
    } else {
        let releases = <ArtistReleases artistName={artist.name} albums={shownReleases} />;
        if (shownReleases.length === 0) {
            releases = <EmptyState icon={SearchX} title="No releases match the filters" />;
        }
        content = (
            <>
                {view === "songs" && <ArtistSongs artistName={artist.name} albums={filteredAlbums} minRating={minRating} />}
                {/* Stays mounted while the songs are shown, so an opened "All releases" stays open when switching back. */}
                <div hidden={view === "songs"}>{releases}</div>
            </>
        );
    }

    return (
        <div className="space-y-3">
            <ArtistSectionHeader
                parents={artistBreadcrumbParents(artist.name)}
                current="Music"
                title={`${artist.name} music`}
                filters={<MusicFilters />}
            />
            {content}
            {/* Below the releases like "Add music" below To-Listen: next to "Filters" it pushed both
                below the breadcrumb on a phone. */}
            <ImportReleasesDialog
                artistId={artist.id}
                artistName={artist.name}
                hasYouTubeChannel={artist.youtubeChannels.length > 0}
                className="w-full"
            />
        </div>
    );
}

/** "/artists/:artist/music/2023": the listened releases of one year. */
export function ArtistMusicYearPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { year = "" } = useParams<{ year: string }>();
    const { data: albums = [], isPending } = useAlbums();
    const { visibleTypes, releaseRating } = useMusicFilterParams();

    const albumsInYear = groupAlbumsByYear(listenedAlbumsOf(albums, artist.id))
        .find((group) => String(group.year) === year)?.albums ?? [];
    const shownReleases = filterAlbumsByType(albumsInYear, visibleTypes)
        .filter((album) => matchesRatingFilter(album.rating, releaseRating));

    let content;
    if (isPending) {
        content = <ArtistMusicSkeleton />;
    } else if (albumsInYear.length === 0) {
        content = <EmptyState icon={CircleAlert} title={`No listened releases from ${year}`} />;
    } else if (shownReleases.length === 0) {
        content = <EmptyState icon={SearchX} title="No releases match the filters" />;
    } else {
        // In a card like the opened "All releases" box, so the rows look the same on both pages.
        content = (
            <Card className="p-2">
                <ReleaseList artistName={artist.name} albums={shownReleases} label={`${artist.name} releases from ${year}`} />
            </Card>
        );
    }

    return (
        <div className="space-y-3">
            <ArtistSectionHeader
                parents={artistSectionParents(artist.name, "music")}
                current={year}
                title={`${artist.name} releases from ${year}`}
                filters={<MusicFilters releasesOnly />}
            />
            {content}
        </div>
    );
}
