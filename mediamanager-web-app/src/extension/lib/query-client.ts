import { QueryClient } from "@tanstack/react-query";

/**
 * The cache of the YouTube page: one for the whole tab (overlay-app.tsx), so the artists and
 * keywords load once, not for every video. Nothing reloads on its own (staleTime): a change in
 * Mediamanager reloads the data (live updates, ADR 0016, see reloadOverlayData). A failed load
 * shows its error with "Try again" at once, so no retry.
 */
export function createOverlayQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            queries: { retry: false, staleTime: Infinity },
        },
    });
}

/**
 * Loads the data again after a change in Mediamanager, e.g. without a deleted highlight. Data of
 * an overlay that is not shown reloads when it is shown again. Pictures stay: a new picture is a
 * new file.
 */
export function reloadOverlayData(queryClient: QueryClient): Promise<void> {
    return queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== "image" });
}

/** The cache keys of the overlay's data. */
export const overlayQueryKeys = {
    video: (youtubeId: string) => ["video", youtubeId] as const,
    artists: ["artists"] as const,
    keywords: ["keywords"] as const,
    /** A saved picture; its file name changes with a new picture, so it never needs a reload. */
    image: (imageFile: string | null) => ["image", imageFile] as const,
};
