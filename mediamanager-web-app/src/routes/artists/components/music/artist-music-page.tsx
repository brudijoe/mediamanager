import { useOutletContext } from "react-router";
import { Music, SearchX } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAlbums } from "@/hooks/useAlbums";
import { filterAlbumsByType, listenedAlbumsOf } from "@/lib/album";
import { matchesRatingFilter } from "@/lib/rating";
import { ArtistReleases } from "./artist-releases";
import { ArtistSongs } from "./artist-songs";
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
 * Music tab of the artist page: the listened releases by year, or the best songs.
 * Which of the two is shown is chosen in "Filters", which sits in the artist page's toolbar.
 * Albums that are still being listened to stay on the Music page.
 */
export function ArtistMusicPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: albums = [], isPending } = useAlbums();
    const { view, visibleTypes, minRating, releaseRating } = useMusicFilterParams();

    if (isPending) {
        return <ArtistMusicSkeleton />;
    }

    const artistAlbums = listenedAlbumsOf(albums, artist.id);
    const filteredAlbums = filterAlbumsByType(artistAlbums, visibleTypes);
    // The release rating only applies to the releases; the songs have their own rating filter.
    const shownReleases = filteredAlbums.filter((album) => matchesRatingFilter(album.rating, releaseRating));

    let content;
    if (artistAlbums.length === 0) {
        content = <EmptyState icon={Music} title={`No listened releases of ${artist.name} yet`} />;
    } else if (filteredAlbums.length === 0) {
        content = <EmptyState icon={SearchX} title="No releases match the filters" />;
    } else {
        // The key starts every artist with closed boxes, because switching artists keeps this page mounted.
        let releases = <ArtistReleases key={artist.id} artistName={artist.name} albums={shownReleases} />;
        if (shownReleases.length === 0) {
            releases = <EmptyState icon={SearchX} title="No releases match the filters" />;
        }
        content = (
            <>
                {view === "songs" && <ArtistSongs artistName={artist.name} albums={filteredAlbums} minRating={minRating} />}
                {/* Stays mounted while the songs are shown, so opened years stay open when switching back. */}
                <div hidden={view === "songs"}>{releases}</div>
            </>
        );
    }

    return (
        <div className="space-y-6">
            {content}
        </div>
    );
}
