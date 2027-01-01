import { cn } from "cn";
import { Card } from "@/components/ui/card";
import { albumCardElementId } from "@/lib/card-element-id";
import { CardActions } from "@/components/common/card-actions";
import { MetaLine } from "@/components/common/meta-line";
import { roundedRowClassName } from "@/components/common/rounded-rows";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AlbumCover } from "@/components/music/album-cover";
import { AlbumHeader } from "@/components/music/album-header";
import { TrackList } from "@/components/music/track-list";
import { formatReleaseDate, releaseTypeLabels } from "@/lib/album";
import type { AlbumDto } from "@/types/types";
import { AlbumStatusSelect } from "./album-status-select";
import { DeleteAlbumButton } from "./delete-album-button";

/**
 * An album being listened to, in the card of its artist, in three parts: the header (cover, title and
 * facts), the songs for rating, and the status with delete at the bottom like on videos.
 */
export function ListeningAlbum({ album }: { album: AlbumDto }) {
    return (
        <div id={albumCardElementId(album.id)} tabIndex={-1} data-testid={`album-card-${album.id}`} className="min-w-0 space-y-4 px-2 py-4 first:pt-2 last:pb-2">
            <AlbumHeader album={album} headingLevel="h4" />
            <TrackList album={album} />
            <CardActions actions={<DeleteAlbumButton album={album} />}>
                <AlbumStatusSelect album={album} />
            </CardActions>
        </div>
    );
}

/** An album to listen to as a short row in the card of its artist, so the queue stays low. */
export function ToListenAlbumRow({ album }: { album: AlbumDto }) {
    return (
        <li
            id={albumCardElementId(album.id)}
            tabIndex={-1}
            data-testid={`album-card-${album.id}`}
            className={cn(roundedRowClassName, "space-y-2 p-2 transition-colors hover:bg-muted/50")}
        >
            <div className="flex items-center gap-3">
                <AlbumCover coverUrl={album.coverUrl} title={album.title} className="size-12" />
                <div className="min-w-0 flex-1">
                    <h4 className="font-semibold leading-snug [overflow-wrap:anywhere]">{album.title}</h4>
                    <div className="mt-1">
                        <MetaLine
                            items={[
                                <Badge key="type" variant="secondary">{releaseTypeLabels[album.type]}</Badge>,
                                formatReleaseDate(album),
                            ]}
                        />
                    </div>
                </div>
            </div>
            <CardActions actions={<DeleteAlbumButton album={album} />}>
                <AlbumStatusSelect album={album} />
            </CardActions>
        </li>
    );
}

/** An artist's card in To-Listen while it loads: the name and one row. */
export function ToListenCardSkeleton() {
    return (
        <Card className="gap-3 p-4" aria-hidden="true">
            <Skeleton className="h-6 w-24" />
            <div className="flex gap-3">
                <Skeleton className="size-12 rounded-md" />
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-5 w-2/3" />
                    <Skeleton className="h-5 w-1/2" />
                </div>
            </div>
            <Skeleton className="h-7 w-24" />
        </Card>
    );
}

/** An artist's card in Listening while it loads: the name, the large header, a few songs and the status, so nothing jumps. */
export function ListeningCardSkeleton() {
    return (
        <Card className="gap-4 p-4" aria-hidden="true">
            <Skeleton className="h-6 w-24" />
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
