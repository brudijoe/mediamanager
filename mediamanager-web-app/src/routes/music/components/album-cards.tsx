import { LabeledType } from "@/components/common/labeled-type";
import { MetaLine } from "@/components/common/meta-line";
import { LabeledRating } from "@/components/common/rating-badge";
import { Card } from "@/components/ui/card";
import { QueueCard } from "@/components/common/queue-card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlbumCover } from "@/components/music/album-cover";
import { TrackList } from "@/components/music/track-list";
import { countDoneTracks, formatReleaseDate, releaseTypeLabels } from "@/lib/album";
import { formatAlbumSummary } from "@/lib/format-duration";
import type { AlbumDto } from "@/types/types";
import { AlbumStatusSelect } from "./album-status-select";
import { DeleteAlbumButton } from "./delete-album-button";

/** Full card for the "Listening" column: details and the song list for rating. */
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
                    <MetaLine
                        items={[
                            <LabeledType key="type" label={releaseTypeLabels[album.type]} />,
                            formatReleaseDate(album),
                            formatAlbumSummary(album.trackCount, album.totalDurationSeconds),
                            album.rating !== null && <LabeledRating rating={album.rating} />,
                            progressText,
                        ]}
                    />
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
