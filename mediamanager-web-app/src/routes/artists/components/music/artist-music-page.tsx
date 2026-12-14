import { useState } from "react";
import { useOutletContext } from "react-router";
import { Music, SearchX } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { EmptyState } from "@/components/common/empty-state";
import { Toolbar } from "@/components/layout/toolbar";
import { Skeleton } from "@/components/ui/skeleton";
import { useAlbums } from "@/hooks/useAlbums";
import { filterAlbumsByType, listenedAlbumsOf, releaseTypes } from "@/lib/album";
import type { ReleaseType } from "@/types/types";
import { ArtistReleases } from "./artist-releases";
import { ArtistSongs } from "./artist-songs";
import { ImportReleasesDialog } from "./import-releases-dialog";
import { MusicFilters, type MusicView } from "./music-filters";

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
 * Which of the two is shown is chosen in "Filters".
 * Albums that are still being listened to stay on the Music page.
 */
export function ArtistMusicPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: albums = [], isPending } = useAlbums();
    const [view, setView] = useState<MusicView>("releases");
    // All types are on at first; turning one off hides it.
    const [visibleTypes, setVisibleTypes] = useState<ReleaseType[]>(releaseTypes);
    // Starts with the favorites; lower ratings are one click away.
    const [minRating, setMinRating] = useState("10");

    if (isPending) {
        return <ArtistMusicSkeleton />;
    }

    const artistAlbums = listenedAlbumsOf(albums, artist.id);
    const filteredAlbums = filterAlbumsByType(artistAlbums, visibleTypes);

    let content;
    if (artistAlbums.length === 0) {
        content = <EmptyState icon={Music} title={`No listened releases of ${artist.name} yet`} />;
    } else if (filteredAlbums.length === 0) {
        content = <EmptyState icon={SearchX} title="No releases match the filters" />;
    } else {
        content = (
            <>
                {view === "songs" && <ArtistSongs artistName={artist.name} albums={filteredAlbums} minRating={minRating} />}
                {/* Stays mounted while the songs are shown, so opened years stay open when switching back.
                    The key starts every artist with closed boxes, because switching artists keeps this page mounted. */}
                <div hidden={view === "songs"}>
                    <ArtistReleases key={artist.id} artistName={artist.name} albums={filteredAlbums} />
                </div>
            </>
        );
    }

    return (
        <div className="space-y-6">
            <Toolbar action={(
                <ImportReleasesDialog
                    artistId={artist.id}
                    artistName={artist.name}
                    hasYouTubeChannel={artist.youtubeChannels.length > 0}
                />
            )}>
                <MusicFilters
                    view={view}
                    onViewChange={setView}
                    visibleTypes={visibleTypes}
                    onVisibleTypesChange={setVisibleTypes}
                    minRating={minRating}
                    onMinRatingChange={setMinRating}
                />
            </Toolbar>
            {content}
        </div>
    );
}
