import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { createEntertainmentChannel, deleteEntertainmentChannel, fetchEntertainmentChannels } from "@/api/entertainment";
import { queryKeys } from "@/hooks/query-keys";

// The videos name their channel of Entertainment, so they reload, too.
function invalidateChannelsAndVideos(queryClient: QueryClient) {
    return Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.entertainmentChannels }),
        queryClient.invalidateQueries({ queryKey: queryKeys.videos }),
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
        onSuccess: () => invalidateChannelsAndVideos(queryClient),
    });
}

export function useDeleteEntertainmentChannel() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: deleteEntertainmentChannel,
        onSuccess: () => invalidateChannelsAndVideos(queryClient),
    });
}
