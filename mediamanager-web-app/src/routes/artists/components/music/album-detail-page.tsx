import { Link, useNavigate, useOutletContext, useParams } from "react-router";
import { CircleAlert, Pencil } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { AlbumCover } from "@/components/music/album-cover";
import { TrackList } from "@/components/music/track-list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAlbums } from "@/hooks/useAlbums";
import { albumStatusLabels, formatReleaseDate, releaseTypeLabels } from "@/lib/album";
import { formatAlbumSummary } from "@/lib/format-duration";
import { albumPath, artistPath } from "@/lib/slug";
import { EditAlbumDialog } from "./edit-album-dialog";

function AlbumDetailSkeleton() {
    return (
        <div className="space-y-6" role="status" aria-label="Loading album">
            <Skeleton className="h-9 w-2/3" />
            <div className="flex gap-4">
                <Skeleton className="size-32 rounded-md" />
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-4 w-1/3" />
                </div>
            </div>
        </div>
    );
}

/**
 * One album of an artist, with its songs and "Edit album".
 * URL: /artists/:artistSlug/music/:year/:albumId
 */
export function AlbumDetailPage() {
    const { albumId } = useParams<{ albumId: string }>();
    const artist = useOutletContext<ArtistWithMembersDto>();
    const navigate = useNavigate();
    const { data: albums = [], isPending, isError } = useAlbums();

    if (isPending) {
        return <AlbumDetailSkeleton />;
    }
    if (isError) {
        return <p role="alert" className="text-sm text-destructive">The album could not be loaded.</p>;
    }

    // The year in the URL is only for readability; the id identifies the album.
    const album = albums.find((item) => item.id === Number(albumId) && item.artistId === artist.id);
    if (!album) {
        return <EmptyState icon={CircleAlert} title="Album not found" />;
    }

    return (
        <div className="space-y-6">
            <PageHeader
                title={album.title}
                description={
                    <span className="flex flex-wrap items-center gap-2">
                        <Link to={artistPath(artist.name, "music")} className="hover:text-foreground hover:underline">
                            {artist.name}
                        </Link>
                        <Badge variant="secondary">{releaseTypeLabels[album.type]}</Badge>
                    </span>
                }
                action={
                    <EditAlbumDialog
                        album={album}
                        trigger={
                            <Button size="sm">
                                <Pencil aria-hidden="true" />
                                Edit album
                            </Button>
                        }
                        // A new release date can change the year, which is part of the URL.
                        onSaved={(saved) => navigate(albumPath(artist.name, saved.releaseYear, saved.id), { replace: true })}
                        onDeleted={() => navigate(artistPath(artist.name, "music"), { replace: true })}
                    />
                }
            />

            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <AlbumCover coverUrl={album.coverUrl} title={album.title} className="size-40 sm:size-48" />
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                    <dt className="text-muted-foreground">Released</dt>
                    <dd>{formatReleaseDate(album)}</dd>
                    <dt className="text-muted-foreground">Length</dt>
                    <dd>{formatAlbumSummary(album.trackCount, album.totalDurationSeconds)}</dd>
                    <dt className="text-muted-foreground">Rating</dt>
                    <dd>{album.rating === null ? "Not rated" : `${album.rating}/10`}</dd>
                    <dt className="text-muted-foreground">Status</dt>
                    <dd>{albumStatusLabels[album.status]}</dd>
                </dl>
            </div>

            <section className="space-y-3">
                <h2 className="text-xl font-semibold">Songs</h2>
                <Card className="p-3">
                    <TrackList album={album} />
                </Card>
            </section>
        </div>
    );
}
