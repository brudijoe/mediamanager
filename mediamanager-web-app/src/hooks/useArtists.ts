import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

export function useCreateMusicArtist() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: createMusicArtist,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.artists }),
    });
}

export function useUpdateArtist() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: updateArtist,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.artists }),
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
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.artists }),
    });
}

export function useUpdateYouTubeChannel() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: updateYouTubeChannel,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.artists }),
    });
}

export function useDeleteYouTubeChannel() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: deleteYouTubeChannel,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.artists }),
    });
}
