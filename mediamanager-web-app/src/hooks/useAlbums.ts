import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    createAlbum,
    deleteAlbum,
    deleteTrack,
    fetchAlbums,
    fetchDiscography,
    rateTrack,
    updateAlbum,
} from "@/api/albums";

const albumsQueryKey = ["albums"];
const discographyQueryKey = ["discography"];

export function useAlbums() {
    return useQuery({
        queryKey: albumsQueryKey,
        queryFn: fetchAlbums,
        staleTime: Infinity,
    });
}

/** Loads the artist's releases from YouTube Music, only while `enabled` (e.g. the dialog is open). */
export function useDiscography(artistId: number, enabled: boolean) {
    return useQuery({
        queryKey: [...discographyQueryKey, artistId],
        queryFn: () => fetchDiscography(artistId),
        enabled,
        // YouTube Music errors (e.g. no channel) do not go away by asking again.
        retry: false,
        // Only used in a dialog, which shows its own error message.
        throwOnError: false,
    });
}

// Every change reloads the album list, so derived values (rating, track count)
// always come from the backend. The discography is reloaded too, because its
// "imported" marks change when albums are added or deleted.
function useAlbumMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: albumsQueryKey });
            queryClient.invalidateQueries({ queryKey: discographyQueryKey });
        },
    });
}

export function useCreateAlbum() {
    return useAlbumMutation(createAlbum);
}

export function useUpdateAlbum() {
    return useAlbumMutation(updateAlbum);
}

export function useDeleteAlbum() {
    return useAlbumMutation(deleteAlbum);
}

export function useRateTrack() {
    return useAlbumMutation(rateTrack);
}

export function useDeleteTrack() {
    return useAlbumMutation(deleteTrack);
}
