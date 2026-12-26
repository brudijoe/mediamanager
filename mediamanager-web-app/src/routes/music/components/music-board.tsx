import { Music } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { LinkBox } from "@/components/common/link-box";
import { StatusBoard, StatusSection, StatusSectionSkeleton } from "@/components/layout/status-board";
import { useAlbums } from "@/hooks/useAlbums";
import { albumSongs } from "@/lib/album";
import { countLabel } from "@/lib/count-label";
import type { AlbumDto } from "@/types/types";
import { DialogMusic } from "./dialog-music";
import { ListeningAlbumCard, ListeningAlbumCardSkeleton, ToListenAlbumCard, ToListenAlbumCardSkeleton } from "./album-cards";

/**
 * Listening and To-Listen side by side. Listened albums are not listed here:
 * they move to their artist page.
 */
export function MusicBoard() {
    const { data: albums = [], isPending } = useAlbums();

    if (isPending) {
        return (
            <div role="status" aria-label="Loading albums">
                <StatusBoard
                    current={<StatusSectionSkeleton><ListeningAlbumCardSkeleton /></StatusSectionSkeleton>}
                    queue={(
                        <StatusSectionSkeleton>
                            <div className="grid gap-3">
                                <ToListenAlbumCardSkeleton />
                                <ToListenAlbumCardSkeleton />
                            </div>
                        </StatusSectionSkeleton>
                    )}
                />
            </div>
        );
    }

    const listeningAlbums = albums.filter((album) => album.status === "listening");
    const toListenAlbums = albums.filter((album) => album.status === "to-listen");

    // With nothing open at all, two empty columns would only repeat each other.
    if (listeningAlbums.length === 0 && toListenAlbums.length === 0) {
        return (
            <div className="space-y-3">
                <EmptyState icon={Music} color="music" title="No albums yet">
                    <DialogMusic />
                </EmptyState>
                <ImportedSongsLink albums={albums} />
            </div>
        );
    }

    return (
        <StatusBoard
            current={
                <StatusSection title="Listening" count={listeningAlbums.length}>
                    <ListeningList albums={listeningAlbums} />
                    <ImportedSongsLink albums={albums} />
                </StatusSection>
            }
            queue={
                <StatusSection title="To-Listen" count={toListenAlbums.length}>
                    <ToListenList albums={toListenAlbums} />
                </StatusSection>
            }
        />
    );
}

/** Leads to the songs from the PC that still need a rating; gone once all are rated. */
function ImportedSongsLink({ albums }: { albums: AlbumDto[] }) {
    const count = albumSongs(albums).filter(({ track }) => track.isImported).length;
    if (count === 0) {
        return null;
    }
    const meta = `${countLabel(count, "song", "songs")} to rate`;
    return <LinkBox title="Imported" meta={meta} label={`Imported (${meta})`} to="/music/imported" />;
}

function ListeningList({ albums }: { albums: AlbumDto[] }) {
    if (albums.length === 0) {
        return <EmptyState icon={Music} color="music" title="Not listening to anything" />;
    }

    // One album per row: a wide card shows its songs right of the facts, two narrow
    // cards side by side would push the songs below them again.
    return (
        <div className="grid gap-3">
            {albums.map((album) => <ListeningAlbumCard key={album.id} album={album} />)}
        </div>
    );
}

// New albums always start as To-Listen, so "Add album" sits at the end of this column
// instead of taking a whole row above the page.
function ToListenList({ albums }: { albums: AlbumDto[] }) {
    let list = <EmptyState icon={Music} color="music" title="No music to listen to yet" />;
    if (albums.length > 0) {
        list = (
            <div className="grid gap-3">
                {albums.map((album) => <ToListenAlbumCard key={album.id} album={album} />)}
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {list}
            <DialogMusic className="w-full" />
        </div>
    );
}
