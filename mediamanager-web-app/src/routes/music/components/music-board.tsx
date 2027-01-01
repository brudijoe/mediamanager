import { Music } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { LinkBox } from "@/components/common/link-box";
import { OwnerName } from "@/components/common/owner-name";
import { RowListCard, TitledCard } from "@/components/common/row-list";
import { StatusBoard, StatusSection, StatusSectionSkeleton } from "@/components/layout/status-board";
import { useAlbums } from "@/hooks/useAlbums";
import { albumSongs } from "@/lib/album";
import { albumOwner, groupByArtist } from "@/lib/artist-groups";
import { countLabel } from "@/lib/count-label";
import type { AlbumDto } from "@/types/types";
import { DialogMusic } from "./dialog-music";
import { ListeningAlbum, ListeningCardSkeleton, ToListenAlbumRow, ToListenCardSkeleton } from "./album-cards";

/**
 * Listening and To-Listen side by side, each with one card per artist (ADR 0056). Listened albums are not listed here:
 * they move to their artist page.
 */
export function MusicBoard() {
    const { data: albums = [], isPending } = useAlbums();

    if (isPending) {
        return (
            <div role="status" aria-label="Loading albums">
                <StatusBoard
                    current={<StatusSectionSkeleton><ListeningCardSkeleton /></StatusSectionSkeleton>}
                    queue={(
                        <StatusSectionSkeleton>
                            <div className="grid gap-3">
                                <ToListenCardSkeleton />
                                <ToListenCardSkeleton />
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

function releasesLabel(albums: AlbumDto[]) {
    return countLabel(albums.length, "release", "releases");
}

function ListeningList({ albums }: { albums: AlbumDto[] }) {
    if (albums.length === 0) {
        return <EmptyState icon={Music} color="music" title="Not listening to anything" />;
    }

    // One album per row: the songs need the width.
    return (
        <div className="grid gap-3">
            {groupByArtist(albums, albumOwner).map(({ key, owner, items }) => (
                <TitledCard key={key} title={<OwnerName owner={owner} />} meta={releasesLabel(items)}>
                    <div className="divide-y">
                        {items.map((album) => <ListeningAlbum key={album.id} album={album} />)}
                    </div>
                </TitledCard>
            ))}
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
                {groupByArtist(albums, albumOwner).map(({ key, owner, items }) => (
                    <RowListCard key={key} title={<OwnerName owner={owner} />} meta={releasesLabel(items)} label={`To-Listen of ${owner.name}`}>
                        {items.map((album) => <ToListenAlbumRow key={album.id} album={album} />)}
                    </RowListCard>
                ))}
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
