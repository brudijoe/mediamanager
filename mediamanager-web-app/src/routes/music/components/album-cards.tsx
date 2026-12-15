import { MetaLine } from "@/components/common/meta-line";
import { LabeledRating } from "@/components/common/rating-badge";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlbumCover } from "@/components/music/album-cover";
import { TrackList } from "@/components/music/track-list";
import { countDoneTracks, formatReleaseDate, releaseTypeLabels } from "@/lib/album";
import { formatAlbumSummary } from "@/lib/format-duration";
import type { AlbumDto } from "@/types/types";
import { AlbumStatusSelect } from "./album-status-select";
import { DeleteAlbumButton } from "./delete-album-button";

/** Full card for the "Listening" tab: details and the song list for rating. */
export function ListeningAlbumCard({ album }: { album: AlbumDto }) {
    // Skipped songs count as done, so the counter shows how many songs are still left.
    const progressText = `${countDoneTracks(album.tracks)}/${album.tracks.length} rated`;

    return (
        <Card data-testid={`album-card-${album.id}`} className="gap-3 p-3">
            <div className="flex gap-3">
                <AlbumCover coverUrl={album.coverUrl} title={album.title} className="size-20 sm:size-24" />
                <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="break-words text-lg font-semibold leading-snug">{album.title}</h3>
                    <p className="break-words text-sm text-muted-foreground">{album.artistName}</p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                        <Badge variant="secondary">{releaseTypeLabels[album.type]}</Badge>
                        <MetaLine
                            items={[
                                formatReleaseDate(album),
                                formatAlbumSummary(album.trackCount, album.totalDurationSeconds),
                                album.rating !== null && <LabeledRating rating={album.rating} />,
                                progressText,
                            ]}
                        />
                    </div>
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <AlbumStatusSelect album={album} />
                <div className="ml-auto">
                    <DeleteAlbumButton album={album} />
                </div>
            </div>
            <TrackList album={album} />
        </Card>
    );
}

/** Compact card for the "To-Listen" tab. */
export function ToListenAlbumCard({ album }: { album: AlbumDto }) {
    return (
        <Card data-testid={`album-card-${album.id}`} className="flex-row flex-wrap items-center gap-3 p-3">
            {/* Wrapped, because Card removes its top padding when an <img> is its first child. */}
            <div className="shrink-0">
                <AlbumCover coverUrl={album.coverUrl} title={album.title} className="size-12" />
            </div>
            <div className="min-w-0 flex-1">
                <h3 className="break-words font-semibold leading-snug">{album.title}</h3>
                <p className="break-words text-sm text-muted-foreground">
                    {album.artistName} · {formatReleaseDate(album)}
                </p>
            </div>
            <div className="flex items-center gap-1">
                <AlbumStatusSelect album={album} />
                <DeleteAlbumButton album={album} />
            </div>
        </Card>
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
