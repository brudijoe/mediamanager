import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
    fetchHiddenVideos,
    fetchSeriesMatches,
    fetchSeriesSuggestions,
    fetchSubscribableChannels,
    saveSubscriptionRules,
    subscribe,
    unsubscribe,
} from "@/api/subscriptions";
import { queryKeys } from "@/hooks/query-keys";

// The subscriptions and their rules decide what the Overview shows. The key also covers
// the hidden videos and suggestions of each channel, which start with it.
export function invalidateSubscriptionsAndNewVideos(queryClient: QueryClient) {
    return Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions }),
        queryClient.invalidateQueries({ queryKey: queryKeys.newVideos }),
    ]);
}

/** Every saved channel that can be subscribed to, with its subscription (ADR 0053). */
export function useSubscribableChannels() {
    return useQuery({
        queryKey: queryKeys.subscriptions,
        queryFn: fetchSubscribableChannels,
        staleTime: Infinity,
    });
}

/** One of them by YouTube's id, which is null while YouTube has not told it. */
export function useSubscribableChannel(youtubeChannelId: string | null) {
    const { data: channels = [], dataUpdatedAt } = useSubscribableChannels();
    return { channel: channels.find((channel) => channel.youtubeChannelId === youtubeChannelId), loadedAt: dataUpdatedAt };
}

export function useHiddenVideos(youtubeChannelId: string) {
    return useQuery({
        queryKey: [...queryKeys.subscriptions, youtubeChannelId, "hidden-videos"],
        queryFn: () => fetchHiddenVideos(youtubeChannelId),
        staleTime: Infinity,
    });
}

/** Only an extra of the form, which shows a failed load itself. */
export function useSeriesSuggestions(youtubeChannelId: string) {
    return useQuery({
        queryKey: [...queryKeys.subscriptions, youtubeChannelId, "series-suggestions"],
        queryFn: () => fetchSeriesSuggestions(youtubeChannelId),
        staleTime: Infinity,
        throwOnError: false,
    });
}

/** Only a preview in a form, which shows a failed load itself. */
export function useSeriesMatches(youtubeChannelId: string, text: string) {
    return useQuery({
        queryKey: [...queryKeys.subscriptions, youtubeChannelId, "matches", text],
        queryFn: () => fetchSeriesMatches(youtubeChannelId, text),
        enabled: text !== "",
        // The last numbers stay until the next ones are there, or the line would flicker with every letter.
        placeholderData: keepPreviousData,
        staleTime: Infinity,
        throwOnError: false,
    });
}

export function useSubscribe() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: subscribe,
        onSuccess: () => invalidateSubscriptionsAndNewVideos(queryClient),
    });
}

export function useUnsubscribe() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: unsubscribe,
        onSuccess: () => invalidateSubscriptionsAndNewVideos(queryClient),
    });
}

export function useSaveSubscriptionRules() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: saveSubscriptionRules,
        onSuccess: () => invalidateSubscriptionsAndNewVideos(queryClient),
    });
}
