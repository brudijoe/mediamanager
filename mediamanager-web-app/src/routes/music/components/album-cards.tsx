import { Card } from "@/components/ui/card";
import { albumCardElementId } from "@/lib/card-element-id";
import { CardActions } from "@/components/common/card-actions";
import { Skeleton } from "@/components/ui/skeleton";
import { AlbumHeader } from "@/components/music/album-header";
import { TrackList } from "@/components/music/track-list";
import type { AlbumDto } from "@/types/types";
import { AlbumStatusSelect } from "./album-status-select";
import { DeleteAlbumButton } from "./delete-album-button";

/**
 * Full card for the "Listening" column in three parts: the header (cover, artist, title and
 * facts), the songs for rating, and the status with delete at the bottom like on videos.
 */
export function ListeningAlbumCard({ album }: { album: AlbumDto }) {
    return (
        <Card id={albumCardElementId(album.id)} tabIndex={-1} data-testid={`album-card-${album.id}`} className="gap-4 p-3">
            <AlbumHeader album={album} />
            <TrackList album={album} />
            <CardActions actions={<DeleteAlbumButton album={album} />}>
                <AlbumStatusSelect album={album} />
            </CardActions>
        </Card>
    );
}

/**
 * Card for the "To-Listen" column: the Listening card without its songs, with a small header
 * (no length or rating yet), so the queue stays short and both columns read the same way.
 */
export function ToListenAlbumCard({ album }: { album: AlbumDto }) {
    return (
        <Card id={albumCardElementId(album.id)} tabIndex={-1} data-testid={`album-card-${album.id}`} className="gap-3 p-3">
            <AlbumHeader album={album} compact />
            <CardActions actions={<DeleteAlbumButton album={album} />}>
                {/* As wide as the cover above it (size-28 in AlbumHeader), so both line up. */}
                <AlbumStatusSelect album={album} className="w-28" />
            </CardActions>
        </Card>
    );
}

/** Loading placeholder of a To-Listen card: the cover with three lines, then the status. */
export function ToListenAlbumCardSkeleton() {
    return (
        <Card className="gap-3 p-3" aria-hidden="true">
            <div className="flex gap-3">
                <Skeleton className="size-28 rounded-md" />
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-5 w-12" />
                    <Skeleton className="h-5 w-2/3" />
                    <Skeleton className="h-4 w-1/2" />
                </div>
            </div>
            <Skeleton className="h-7 w-28" />
        </Card>
    );
}

/** The Listening card while it loads: the large header, a few songs and the status, so nothing jumps. */
export function ListeningAlbumCardSkeleton() {
    return (
        <Card className="gap-4 p-3" aria-hidden="true">
            <div className="flex flex-wrap gap-4">
                <Skeleton className="size-40 rounded-md" />
                <div className="flex min-w-44 flex-1 flex-col justify-end gap-2">
                    <Skeleton className="h-5 w-12" />
                    <Skeleton className="h-8 w-2/3" />
                    <Skeleton className="h-5 w-1/2" />
                </div>
            </div>
            <Skeleton className="h-48" />
            <Skeleton className="h-7 w-24" />
        </Card>
    );
}
