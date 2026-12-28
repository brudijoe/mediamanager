import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dismissNewVideo, fetchNewVideos, restoreNewVideo } from "@/api/new-videos";
import { queryKeys } from "@/hooks/query-keys";

export function useNewVideos() {
    return useQuery({
        queryKey: queryKeys.newVideos,
        queryFn: fetchNewVideos,
        // Like the videos: live updates reload it, also after the backend found new ones.
        staleTime: Infinity,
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
