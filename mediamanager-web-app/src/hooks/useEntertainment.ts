import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { createEntertainmentChannel, deleteEntertainmentChannel, fetchEntertainmentChannels, updateEntertainmentChannel } from "@/api/entertainment";
import { queryKeys } from "@/hooks/query-keys";

// The videos name their channel of Entertainment, and it decides whether a tag is used as a topic
// or a keyword, also in the keywords of an artist (ADR 0055). Only saved channels can be subscribed to.
function invalidateChannelsAndTheirUse(queryClient: QueryClient) {
    return Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.entertainmentChannels }),
        queryClient.invalidateQueries({ queryKey: queryKeys.videos }),
        queryClient.invalidateQueries({ queryKey: queryKeys.keywords }),
        queryClient.invalidateQueries({ queryKey: queryKeys.artists }),
        queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions }),
        queryClient.invalidateQueries({ queryKey: queryKeys.newVideos }),
    ]);
}

export function useEntertainmentChannels() {
    return useQuery({
        queryKey: queryKeys.entertainmentChannels,
        queryFn: fetchEntertainmentChannels,
        staleTime: Infinity,
    });
}

export function useCreateEntertainmentChannel() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: createEntertainmentChannel,
        onSuccess: () => invalidateChannelsAndTheirUse(queryClient),
    });
}

// The status changes nothing about its videos, so only the channels reload.
export function useUpdateEntertainmentChannel() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: updateEntertainmentChannel,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.entertainmentChannels }),
    });
}

export function useDeleteEntertainmentChannel() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: deleteEntertainmentChannel,
        onSuccess: () => invalidateChannelsAndTheirUse(queryClient),
    });
}
