import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createKeyword, deleteKeyword, fetchKeywords, updateKeyword } from "@/api/keywords";
import { sortKeywordsByUsage } from "@/lib/usage-order";
import { queryKeys } from "@/hooks/query-keys";

// Every keyword list shows the most used keywords first.
// The counts change when videos or highlights are saved; those mutations
// reload the keywords (see useVideos.ts), so the list is not reloaded on every
// mount. That also keeps the order stable while a dialog is open.
// Dialogs pass { throwOnError: false } and show a small inline error instead,
// so a failed list inside a dialog does not replace the whole page.
export function useKeywords(options: { throwOnError?: boolean } = {}) {
    return useQuery({
        ...options,
        queryKey: queryKeys.keywords,
        queryFn: fetchKeywords,
        select: sortKeywordsByUsage,
        staleTime: Infinity,
    });
}

export function useCreateKeyword() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: createKeyword,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.keywords }),
    });
}

// Only unused keywords can be deleted, so no video changes and only the keywords reload.
export function useDeleteKeyword() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: deleteKeyword,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.keywords }),
    });
}

// A rename also changes the keywords of videos and highlights, and the artists carry theirs (ADR 0055).
export function useUpdateKeyword() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: updateKeyword,
        onSuccess: () => Promise.all([
            queryClient.invalidateQueries({ queryKey: queryKeys.keywords }),
            queryClient.invalidateQueries({ queryKey: queryKeys.videos }),
            queryClient.invalidateQueries({ queryKey: queryKeys.artists }),
        ]),
    });
}

