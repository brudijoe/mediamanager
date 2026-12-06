import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    createAlbum,
    deleteAlbum,
    deleteTrack,
    fetchAlbums,
    rateTrack,
    updateAlbum,
} from "@/api/albums";

const albumsQueryKey = ["albums"];

export function useAlbums() {
    return useQuery({
        queryKey: albumsQueryKey,
        queryFn: fetchAlbums,
        staleTime: Infinity,
    });
}

// Every change reloads the album list, so derived values (rating, track count)
// always come from the backend.
function useAlbumMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: albumsQueryKey }),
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
