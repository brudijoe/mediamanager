import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
    createMusicArtist,
    createYouTubeChannel,
    deleteYouTubeChannel,
    fetchArtists,
    updateArtist,
    updateMember,
    updateYouTubeChannel,
} from "@/api/artists";
import { queryKeys } from "@/hooks/query-keys";

// Dialogs pass { throwOnError: false } and show a small inline error instead,
// so a failed list inside a dialog does not replace the whole page.
export function useArtists(options: { throwOnError?: boolean } = {}) {
    return useQuery({
        ...options,
        queryKey: queryKeys.artists,
        queryFn: fetchArtists,
        staleTime: Infinity,
    });
}

// Albums without a saved artist find theirs by its name.
function invalidateArtistsAndAlbums(queryClient: QueryClient) {
    return Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.artists }),
        queryClient.invalidateQueries({ queryKey: queryKeys.albums }),
    ]);
}

// A video knows the saved channel that uploaded it, and only saved channels can be subscribed to.
function invalidateChannels(queryClient: QueryClient) {
    return Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.artists }),
        queryClient.invalidateQueries({ queryKey: queryKeys.videos }),
        queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions }),
        queryClient.invalidateQueries({ queryKey: queryKeys.newVideos }),
    ]);
}

export function useCreateMusicArtist() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: createMusicArtist,
        onSuccess: () => invalidateArtistsAndAlbums(queryClient),
    });
}

export function useUpdateArtist() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: updateArtist,
        onSuccess: () => invalidateArtistsAndAlbums(queryClient),
    });
}

export function useUpdateMember() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: updateMember,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.artists }),
    });
}

export function useCreateYouTubeChannel() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: createYouTubeChannel,
        onSuccess: () => invalidateChannels(queryClient),
    });
}

export function useUpdateYouTubeChannel() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: updateYouTubeChannel,
        onSuccess: () => invalidateChannels(queryClient),
    });
}

export function useDeleteYouTubeChannel() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: deleteYouTubeChannel,
        onSuccess: () => invalidateChannels(queryClient),
    });
}
