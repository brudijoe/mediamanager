import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/hooks/query-keys";
import {
    addRewatch,
    createVideo,
    deleteRewatch,
    deleteVideo,
    deleteVideoHighlight,
    fetchVideos,
    refreshVideoMetadata,
    saveVideoHighlight,
    updateVideoDetails,
} from "@/api/videos";

// Saving or deleting videos and highlights changes how often keywords are used.
function invalidateVideosAndKeywords(queryClient: QueryClient) {
    return Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.videos }),
        queryClient.invalidateQueries({ queryKey: queryKeys.keywords }),
    ]);
}

export function useVideos() {
    return useQuery({
        queryKey: queryKeys.videos,
        queryFn: fetchVideos,
        // Never stale, so it is not reloaded on mount, focus or reconnect;
        // live updates (useLiveUpdates) reload it after every change.
        staleTime: Infinity,
    });
}

export function useCreateVideo() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: createVideo,
        onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.videos }),
    });
}

export function useDeleteVideo() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: deleteVideo,
        onSuccess: () => invalidateVideosAndKeywords(queryClient),
    });
}

export function useRefreshVideoMetadata() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: refreshVideoMetadata,
        onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.videos }),
    });
}

export function useUpdateVideoDetails() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: updateVideoDetails,
        onSuccess: () => invalidateVideosAndKeywords(queryClient),
    });
}

export function useAddRewatch() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: addRewatch,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.videos }),
    });
}

export function useDeleteRewatch() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: deleteRewatch,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.videos }),
    });
}

export function useSaveVideoHighlight() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: saveVideoHighlight,
        onSuccess: () => invalidateVideosAndKeywords(queryClient),
    });
}

export function useDeleteVideoHighlight() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: deleteVideoHighlight,
        onSuccess: () => invalidateVideosAndKeywords(queryClient),
    });
}

