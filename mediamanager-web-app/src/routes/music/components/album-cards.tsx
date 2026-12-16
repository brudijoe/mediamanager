import { DetailFacts } from "@/components/common/detail-card";
import { Card } from "@/components/ui/card";
import { QueueCard } from "@/components/common/queue-card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlbumCover } from "@/components/music/album-cover";
import { AlbumFactRows } from "@/components/music/album-fact-rows";
import { TrackList } from "@/components/music/track-list";
import { formatReleaseDate } from "@/lib/album";
import type { AlbumDto } from "@/types/types";
import { AlbumStatusSelect } from "./album-status-select";
import { DeleteAlbumButton } from "./delete-album-button";

/**
 * Full card for the "Listening" column: names with delete on top, the facts like on the
 * album page, the songs for rating, and the status at the bottom left like on videos.
 */
export function ListeningAlbumCard({ album }: { album: AlbumDto }) {
    return (
        <Card data-testid={`album-card-${album.id}`} className="gap-3 p-3">
            <div>
                <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 break-words text-sm text-muted-foreground">{album.artistName}</p>
                    {/* Top right, like on all other video and album cards. The negative margins
                        keep the line as high as its text and put the icon at the corner. */}
                    <div className="-my-1 -mr-1 shrink-0">
                        <DeleteAlbumButton album={album} />
                    </div>
                </div>
                <h3 className="font-semibold leading-snug [overflow-wrap:anywhere]">{album.title}</h3>
            </div>
            <DetailFacts media={<AlbumCover coverUrl={album.coverUrl} title={album.title} className="size-24" />}>
                <AlbumFactRows album={album} showStatus={false} />
            </DetailFacts>
            <TrackList album={album} />
            <div>
                <AlbumStatusSelect album={album} />
            </div>
        </Card>
    );
}

/** Card for the "To-Listen" column, built like the To-Watch videos. */
export function ToListenAlbumCard({ album }: { album: AlbumDto }) {
    return (
        <QueueCard
            testId={`album-card-${album.id}`}
            subtitle={`${album.artistName} · ${formatReleaseDate(album)}`}
            title={album.title}
            // 160px is about as high as a video thumbnail in the column, so both lists stay short.
            media={<AlbumCover coverUrl={album.coverUrl} title={album.title} className="mx-auto size-40" />}
            status={<AlbumStatusSelect album={album} />}
            deleteButton={<DeleteAlbumButton album={album} />}
        />
    );
}

export function AlbumCardSkeleton() {
    return (
        <Card className="flex-row items-center gap-3 p-3" aria-hidden="true">
            <Skeleton className="size-12 rounded-md" />
            <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/3" />
            </div>
        </Card>
    );
}
