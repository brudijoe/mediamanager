import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    dismissNewVideo,
    fetchNewVideos,
    fetchSeriesSuggestionsOfVideo,
    hideSeriesOfVideo,
    refreshNewVideo,
    restoreNewVideo,
} from "@/api/new-videos";
import { queryKeys } from "@/hooks/query-keys";

export function useNewVideos() {
    return useQuery({
        queryKey: queryKeys.newVideos,
        queryFn: fetchNewVideos,
        // Like the videos: live updates reload it, also after the backend found new ones.
        staleTime: Infinity,
    });
}

/** For a dialog, which shows a failed load itself. */
export function useSeriesSuggestionsOfVideo(youtubeVideoId: string) {
    return useQuery({
        queryKey: [...queryKeys.newVideos, youtubeVideoId, "series-suggestions"],
        queryFn: () => fetchSeriesSuggestionsOfVideo(youtubeVideoId),
        staleTime: Infinity,
        throwOnError: false,
    });
}

export function useRefreshNewVideo() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: refreshNewVideo,
        // Also after an error, like for a saved video: the cooldown may have been started elsewhere.
        onSettled: () => Promise.all([
            queryClient.invalidateQueries({ queryKey: queryKeys.newVideos }),
            // The hidden videos of a channel are loaded with its subscription.
            queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions }),
        ]),
    });
}

export function useHideSeriesOfVideo() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: hideSeriesOfVideo,
        onSuccess: () => Promise.all([
            queryClient.invalidateQueries({ queryKey: queryKeys.newVideos }),
            // The channel has another rule and more hidden videos.
            queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions }),
        ]),
    });
}

export function useDismissNewVideo() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: dismissNewVideo,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.newVideos }),
    });
}

export function useRestoreNewVideo() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: restoreNewVideo,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.newVideos }),
    });
}
