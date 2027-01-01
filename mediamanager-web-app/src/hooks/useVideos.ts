import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/hooks/query-keys";
import {
    addRewatch,
    createVideo,
    deleteRewatch,
    deleteVideo,
    deleteVideoHighlight,
    fetchRelatedSuggestions,
    fetchVideos,
    refreshVideoMetadata,
    saveVideoHighlight,
    setRelatedVideos,
    updateVideoDetails,
} from "@/api/videos";

// Channels of Entertainment carry the average rating of their videos (ADR 0041).
function invalidateVideosAndEverythingCounted(queryClient: QueryClient) {
    return Promise.all([
        invalidateVideosKeywordsAndArtists(queryClient),
        queryClient.invalidateQueries({ queryKey: queryKeys.entertainmentChannels }),
    ]);
}

// Saving or deleting videos and highlights changes how often keywords are used, and the counts
// of artists and members (ADR 0055).
function invalidateVideosKeywordsAndArtists(queryClient: QueryClient) {
    return Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.videos }),
        queryClient.invalidateQueries({ queryKey: queryKeys.keywords }),
        queryClient.invalidateQueries({ queryKey: queryKeys.artists }),
    ]);
}

// A saved video is neither new nor hidden by the rules of its channel (ADR 0053).
function invalidateNewAndHiddenVideos(queryClient: QueryClient) {
    return Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.newVideos }),
        queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions }),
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
        onSettled: () => Promise.all([
            queryClient.invalidateQueries({ queryKey: queryKeys.videos }),
            invalidateNewAndHiddenVideos(queryClient),
        ]),
    });
}

export function useDeleteVideo() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: deleteVideo,
        onSuccess: () => Promise.all([
            invalidateVideosAndEverythingCounted(queryClient),
            // One of the last 30 days is new again.
            invalidateNewAndHiddenVideos(queryClient),
        ]),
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
        onSuccess: () => invalidateVideosAndEverythingCounted(queryClient),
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

/** Loaded once per opening of the dialog, which shows a failed load itself. */
export function useRelatedSuggestions(videoId: number) {
    return useQuery({
        queryKey: [...queryKeys.relatedSuggestions, videoId],
        queryFn: () => fetchRelatedSuggestions(videoId),
        // "static": also not reloaded by live updates. The server reports the change while the dialog
        // still says "Saving…", and the new suggestions would replace the list the user chose from.
        staleTime: "static",
        // Forgotten on closing, so the next opening asks again.
        gcTime: 0,
        throwOnError: false,
    });
}

export function useSetRelatedVideos() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: setRelatedVideos,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.videos }),
    });
}

export function useSaveVideoHighlight() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: saveVideoHighlight,
        onSuccess: () => invalidateVideosKeywordsAndArtists(queryClient),
    });
}

export function useDeleteVideoHighlight() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: deleteVideoHighlight,
        onSuccess: () => invalidateVideosKeywordsAndArtists(queryClient),
    });
}

