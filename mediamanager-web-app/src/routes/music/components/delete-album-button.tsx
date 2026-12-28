import { DeleteIconButton } from "@/components/common/delete-icon-button";
import { useDeleteAlbum } from "@/hooks/useAlbums";
import type { AlbumDto } from "@/types/types";

type DeleteAlbumButtonProps = {
    album: Pick<AlbumDto, "id" | "title">;
    /** E.g. to leave the album page, which shows nothing once the album is gone. */
    onDeleted?: () => void;
    /** Right of the breadcrumb on the album's page. */
    inHeader?: boolean;
};

export function DeleteAlbumButton({ album, onDeleted, inHeader }: DeleteAlbumButtonProps) {
    const deleteMutation = useDeleteAlbum();

    async function deleteAlbum() {
        // mutateAsync instead of mutate's onSuccess: the reload removes the album, which can unmount
        // this button before mutate's callbacks would run, so the page would never leave.
        await deleteMutation.mutateAsync(album.id);
        onDeleted?.();
    }

    return (
        <DeleteIconButton
            thing="album"
            label={`Delete ${album.title}`}
            description={`${album.title} and the ratings of its songs will be removed.`}
            isPending={deleteMutation.isPending}
            error={deleteMutation.error?.message}
            onOpen={() => deleteMutation.reset()}
            onConfirm={deleteAlbum}
            inHeader={inHeader}
        />
    );
}
