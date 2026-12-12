import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/hooks/query-keys";
import {
    createLink,
    deleteLink,
    deleteVideoHighlight,
    fetchLinks,
    refreshLinkMetadata,
    saveVideoHighlight,
    updateLinkDetails,
} from "@/api/links";

// Saving or deleting videos and highlights changes how often keywords are used.
function invalidateLinksAndKeywords(queryClient: QueryClient) {
    return Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.links }),
        queryClient.invalidateQueries({ queryKey: queryKeys.keywords }),
    ]);
}

export function useLinks() {
    return useQuery({
        queryKey: queryKeys.links,
        queryFn: fetchLinks,
        refetchOnMount: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        staleTime: Infinity
    });
}

export function useCreateLink() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: createLink,
        onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.links }),
    });
}

export function useDeleteLink() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: deleteLink,
        onSuccess: () => invalidateLinksAndKeywords(queryClient),
    });
}

export function useRefreshLinkMetadata() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: refreshLinkMetadata,
        onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.links }),
    });
}

export function useUpdateLinkDetails() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: updateLinkDetails,
        onSuccess: () => invalidateLinksAndKeywords(queryClient),
    });
}

export function useSaveVideoHighlight() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: saveVideoHighlight,
        onSuccess: () => invalidateLinksAndKeywords(queryClient),
    });
}

export function useDeleteVideoHighlight() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: deleteVideoHighlight,
        onSuccess: () => invalidateLinksAndKeywords(queryClient),
    });
}

