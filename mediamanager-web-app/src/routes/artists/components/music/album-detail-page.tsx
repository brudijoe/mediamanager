import { useNavigate, useOutletContext, useParams } from "react-router";
import { CircleAlert } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { EmptyState } from "@/components/common/empty-state";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { EditIconButton } from "@/components/common/edit-icon-button";
import { DetailTitleCard } from "@/components/common/detail-card";
import { AlbumFactsAndSongs } from "@/components/music/album-facts-and-songs";
import { Skeleton } from "@/components/ui/skeleton";
import { useAlbums } from "@/hooks/useAlbums";
import { albumPath, artistYearPath } from "@/lib/slug";
import { albumYearParents } from "../artist/artist-breadcrumb";
import { AlbumStatusSelect } from "@/routes/music/components/album-status-select";
import { DeleteAlbumButton } from "@/routes/music/components/delete-album-button";
import { EditAlbumDialog } from "./edit-album-dialog";

function AlbumDetailSkeleton() {
    return (
        <div className="space-y-6" role="status" aria-label="Loading album">
            <Skeleton className="h-9 w-2/3" />
            <div className="flex gap-4">
                <Skeleton className="size-40 rounded-md" />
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
                // The year leads to the other releases of that year.
                parents={albumYearParents(artist.name, album.releaseYear)}
                current={album.title}
            />

            {/* Like the Listening card, with the songs right of the facts as soon as they fit. */}
            <DetailTitleCard
                title={album.title}
                actions={(
                    <>
                        <EditAlbumDialog
                            album={album}
                            trigger={<EditIconButton thing="album" />}
                            // A new release date can change the year, which is part of the URL.
                            onSaved={(saved) => navigate(albumPath(artist.name, saved.releaseYear, saved.id), { replace: true })}
                        />
                        <DeleteAlbumButton
                            album={album}
                            onDeleted={() => navigate(artistYearPath(artist.name, "music", String(album.releaseYear)), { replace: true })}
                        />
                    </>
                )}
                status={<AlbumStatusSelect album={album} />}
            >
                <AlbumFactsAndSongs album={album} songsBesideFrom="lg" showStatus={false} />
            </DetailTitleCard>
        </div>
    );
}
