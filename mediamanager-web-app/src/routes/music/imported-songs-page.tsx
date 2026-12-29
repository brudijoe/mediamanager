import { useState } from "react";
import { Music, SearchX } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { RowList } from "@/components/common/row-list";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { Toolbar } from "@/components/layout/toolbar";
import { ToolbarSearch } from "@/components/layout/toolbar-search";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAlbums } from "@/hooks/useAlbums";
import { useArtists } from "@/hooks/useArtists";
import { albumSongs } from "@/lib/album";
import { compareNames } from "@/lib/compare-names";
import { useSearchParam } from "@/routes/artists/components/search-param";
import { ImportedSongRow } from "./components/imported-song-row";

/** "/music/imported": the songs from the PC that are not rated yet, across all artists (ADR 0042). */
export function ImportedSongsPage() {
    const { data: albums = [], isPending: albumsPending } = useAlbums();
    const { data: artists = [], isPending: artistsPending } = useArtists();
    const { search, setSearch } = useSearchParam();
    // Songs rated on this visit stay in the list: a wrong tap can be corrected, and no row
    // moves under the finger. They are gone the next time the page opens.
    const [ratedTrackIds, setRatedTrackIds] = useState<number[]>([]);

    const songs = albumSongs(albums)
        .filter(({ track }) => track.isImported || ratedTrackIds.includes(track.id))
        .map((song) => ({ ...song, artist: artists.find((artist) => artist.id === song.album.matchedArtistId) }));

    const normalizedSearch = search.trim().toLocaleLowerCase();
    const shownSongs = songs.filter(({ track, album, artist }) => {
        const texts = [track.title, album.title, album.artistName, artist?.name ?? ""];
        return texts.some((text) => text.toLocaleLowerCase().includes(normalizedSearch));
    });
    // By artist, like the folder on the PC; the songs of an album stay together in their order.
    shownSongs.sort((first, second) => {
        const firstName = first.artist?.name ?? first.album.artistName;
        const secondName = second.artist?.name ?? second.album.artistName;
        return compareNames(firstName, secondName);
    });

    let content = (
        <Card className="p-2">
            <RowList label="Imported songs">
                {shownSongs.map(({ track, album, artist }) => (
                    <ImportedSongRow
                        key={track.id}
                        song={{ track, album }}
                        artist={artist}
                        onRate={(trackId) => setRatedTrackIds((current) => [...current, trackId])}
                    />
                ))}
            </RowList>
        </Card>
    );
    if (albumsPending || artistsPending) {
        content = (
            <div className="space-y-3" role="status" aria-label="Loading songs">
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-xl" />
            </div>
        );
    } else if (songs.length === 0) {
        content = <EmptyState icon={Music} color="music" title="All imported songs are rated" />;
    } else if (shownSongs.length === 0) {
        content = <EmptyState icon={SearchX} title="No songs match your search" />;
    }

    return (
        <section className="space-y-3">
            {/* One wrapper, so space-y-3 adds no gap for the hidden title. */}
            <div>
                <h1 className="sr-only">Imported songs</h1>
                <DetailBreadcrumb parents={[{ label: "Music", to: "/music" }]} current="Imported" />
            </div>
            <Toolbar>
                <ToolbarSearch label="Search songs" value={search} onChange={setSearch} />
            </Toolbar>
            {content}
        </section>
    );
}
