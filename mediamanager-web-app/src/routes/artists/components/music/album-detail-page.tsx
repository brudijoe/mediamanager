import { useNavigate, useOutletContext, useParams } from "react-router";
import { CircleAlert } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { EmptyState } from "@/components/common/empty-state";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { EditIconButton } from "@/components/common/edit-icon-button";
import { CardActions } from "@/components/common/card-actions";
import { AlbumHeader } from "@/components/music/album-header";
import { TrackList } from "@/components/music/track-list";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAlbums } from "@/hooks/useAlbums";
import { albumPath, artistYearPath } from "@/lib/slug";
import { albumYearParents } from "../artist/artist-breadcrumb";
import { AlbumStatusSelect } from "@/routes/music/components/album-status-select";
import { DeleteAlbumButton } from "@/routes/music/components/delete-album-button";
import { EditAlbumDialog } from "./edit-album-dialog";

function AlbumDetailSkeleton() {
    return (
        <div className="space-y-3" role="status" aria-label="Loading album">
            <Skeleton className="h-8 w-2/3" />
            <div className="flex gap-4">
                <Skeleton className="size-40 rounded-md" />
                <div className="flex flex-1 flex-col justify-end gap-2">
                    <Skeleton className="h-5 w-12" />
                    <Skeleton className="h-8 w-2/3" />
                    <Skeleton className="h-4 w-1/2" />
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
        <div className="space-y-3">
            <DetailBreadcrumb
                // The year leads to the other releases of that year.
                parents={albumYearParents(artist.name, album.releaseYear)}
                current={album.title}
            />

            {/* Built like the Listening card, so an album looks the same everywhere. */}
            <Card className="gap-4 p-3">
                <AlbumHeader album={album} headingLevel="h1" />
                <TrackList album={album} />
                <CardActions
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
                >
                    <AlbumStatusSelect album={album} />
                </CardActions>
            </Card>
        </div>
    );
}
