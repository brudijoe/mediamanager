import { Music } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { useAlbums } from "@/hooks/useAlbums";
import { AlbumCardSkeleton, ListeningAlbumCard, ToListenAlbumCard } from "./album-cards";

type AlbumListProps = {
    // Listened albums are not listed here: they move to their artist page.
    status: "listening" | "to-listen";
};

export function AlbumList({ status }: AlbumListProps) {
    const { data: albums = [], isPending, isError } = useAlbums();

    if (isPending) {
        return (
            <div className="grid gap-3 md:grid-cols-2" role="status" aria-label="Loading albums">
                <AlbumCardSkeleton />
                <AlbumCardSkeleton />
            </div>
        );
    }

    if (isError) {
        return <p role="alert" className="text-sm text-destructive">The albums could not be loaded.</p>;
    }

    const filteredAlbums = albums.filter((album) => album.status === status);
    if (filteredAlbums.length === 0) {
        return <EmptyState icon={Music} title="No albums yet" />;
    }

    if (status === "listening") {
        return (
            // Two columns only on wide screens, so the song lists keep enough room.
            <div className="grid gap-3 lg:grid-cols-2">
                {filteredAlbums.map((album) => <ListeningAlbumCard key={album.id} album={album} />)}
            </div>
        );
    }

    return (
        <div className="grid gap-3 md:grid-cols-2">
            {filteredAlbums.map((album) => <ToListenAlbumCard key={album.id} album={album} />)}
        </div>
    );
}
