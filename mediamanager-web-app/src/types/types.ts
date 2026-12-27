import type { components } from "@/api/generated/openapi";

export type VideoDto = components["schemas"]["Video"];
export type VideoDetailsInput = components["schemas"]["VideoDetailsInput"];
export type HighlightInput = components["schemas"]["HighlightInput"];
export type VideoHighlightDto = components["schemas"]["VideoHighlight"];

export type VideoProps = {
    video: VideoDto;
}

export type VideoRowProps = VideoProps & {
    /** When the video was loaded from the backend (ms). The refresh cooldown counts from here. */
    fetchedAt: number;
    isDeleting: boolean;
    deleteError: string | null;
    isRefreshing: boolean;
    refreshError: string | null;
    isSavingDetails: boolean;
    detailsError: string | null;
    /** Called when the delete dialog opens, to clear the error of an earlier try. */
    onOpenDelete: () => void;
    /** Resolves once the video is deleted: the dialog stays open until then. */
    onDelete: () => Promise<unknown>;
    onRefresh: () => void;
    onSaveDetails: (details: VideoDetailsInput, onSuccess: () => void) => void;
};

export type AlbumDto = components["schemas"]["Album"];
export type AlbumTrackDto = components["schemas"]["AlbumTrack"];
export type AlbumStatus = components["schemas"]["AlbumStatus"];
export type ReleaseType = components["schemas"]["ReleaseType"];
export type CreateAlbumRequest = components["schemas"]["CreateAlbumRequest"];
export type AlbumUpdateInput = components["schemas"]["AlbumUpdateInput"];
export type ReleaseDto = components["schemas"]["Release"];
