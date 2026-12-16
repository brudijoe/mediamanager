import { useNavigate, useOutletContext, useParams } from "react-router";
import { CircleAlert, Pencil } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { EmptyState } from "@/components/common/empty-state";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { AlbumCover } from "@/components/music/album-cover";
import { AlbumFactRows } from "@/components/music/album-fact-rows";
import { TrackList } from "@/components/music/track-list";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DetailCard } from "@/components/common/detail-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAlbums } from "@/hooks/useAlbums";
import { albumPath, artistPath } from "@/lib/slug";
import { artistBreadcrumbParents } from "../artist/artist-breadcrumb";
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
    const { data: albums = [], isPending } = useAlbums();

    if (isPending) {
        return <AlbumDetailSkeleton />;
    }

    // The year in the URL is only for readability; the id identifies the album.
    const album = albums.find((item) => item.id === Number(albumId) && item.artistId === artist.id);
    if (!album) {
        return <EmptyState icon={CircleAlert} title="Album not found" />;
    }

    return (
        <div className="space-y-6">
            <DetailBreadcrumb
                // "Music" leads back to the tab the album was opened from.
                parents={[...artistBreadcrumbParents(artist.name), { label: "Music", to: artistPath(artist.name, "music") }]}
                current={album.title}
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

            <DetailCard title={album.title} media={<AlbumCover coverUrl={album.coverUrl} title={album.title} className="size-40 sm:size-48" />}>
                <AlbumFactRows album={album} />
            </DetailCard>

            <section className="space-y-3">
                <h2 className="text-xl font-semibold">Songs</h2>
                <Card className="p-3">
                    <TrackList album={album} />
                </Card>
            </section>
        </div>
    );
}
