import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    createLink,
    deleteLink,
    deleteVideoHighlight,
    fetchLinks,
    refreshLinkMetadata,
    saveVideoHighlight,
    updateLinkDetails,
} from "@/api/links";

export function useLinks() {
    return useQuery({
        queryKey: ["links"],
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
        onSettled: () => queryClient.invalidateQueries({ queryKey: ["links"] }),
    });
}

export function useDeleteLink() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: deleteLink,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["links"] }),
    });
}

export function useRefreshLinkMetadata() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: refreshLinkMetadata,
        onSettled: () => queryClient.invalidateQueries({ queryKey: ["links"] }),
    });
}

export function useUpdateLinkDetails() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: updateLinkDetails,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["links"] }),
    });
}

export function useSaveVideoHighlight() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: saveVideoHighlight,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["links"] }),
    });
}

export function useDeleteVideoHighlight() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: deleteVideoHighlight,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["links"] }),
    });
}

