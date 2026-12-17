import { Music } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { QueueCardSkeleton } from "@/components/common/queue-card";
import { StatusBoard, StatusSection, StatusSectionSkeleton } from "@/components/layout/status-board";
import { useAlbums } from "@/hooks/useAlbums";
import type { AlbumDto } from "@/types/types";
import { DialogMusic } from "./dialog-music";
import { AlbumCardSkeleton, ListeningAlbumCard, ToListenAlbumCard } from "./album-cards";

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
                    current={<StatusSectionSkeleton><AlbumCardSkeleton /></StatusSectionSkeleton>}
                    queue={(
                        <StatusSectionSkeleton>
                            <div className="grid gap-3">
                                <QueueCardSkeleton mediaClassName="size-20" />
                                <QueueCardSkeleton mediaClassName="size-20" />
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
            <EmptyState icon={Music} title="No albums yet">
                <DialogMusic />
            </EmptyState>
        );
    }

    return (
        <StatusBoard
            current={
                <StatusSection title="Listening" count={listeningAlbums.length}>
                    <ListeningList albums={listeningAlbums} />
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

function ListeningList({ albums }: { albums: AlbumDto[] }) {
    if (albums.length === 0) {
        return <EmptyState icon={Music} title="Not listening to anything" />;
    }

    // One album per row: a wide card shows its songs right of the facts, two narrow
    // cards side by side would push the songs below them again.
    return (
        <div className="grid gap-3">
            {albums.map((album) => <ListeningAlbumCard key={album.id} album={album} />)}
        </div>
    );
}

// New albums always start as To-Listen, so "Add music" sits at the end of this column
// instead of taking a whole row above the page.
function ToListenList({ albums }: { albums: AlbumDto[] }) {
    let list = <EmptyState icon={Music} title="No music to listen to yet" />;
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
