import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createKeyword, fetchKeywords, renameKeyword } from "@/api/keywords";
import { sortKeywordsByUsage } from "@/lib/usage-order";

export const keywordsQueryKey = ["keywords"];

// Every keyword list shows the most used keywords first.
// The counts change when videos or highlights are saved; those mutations
// reload the keywords (see useLinks.ts), so the list is not reloaded on every
// mount. That also keeps the order stable while a dialog is open.
export function useKeywords() {
    return useQuery({
        queryKey: keywordsQueryKey,
        queryFn: fetchKeywords,
        select: sortKeywordsByUsage,
        staleTime: Infinity,
    });
}

export function useCreateKeyword() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: createKeyword,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: keywordsQueryKey }),
    });
}

// A rename also changes the keywords of videos and highlights, so links are reloaded too.
export function useRenameKeyword() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: renameKeyword,
        onSuccess: () => Promise.all([
            queryClient.invalidateQueries({ queryKey: keywordsQueryKey }),
            queryClient.invalidateQueries({ queryKey: ["links"] }),
        ]),
    });
}

