import type { components } from "@/api/generated/openapi";

export type LinkDto = components["schemas"]["Link"];
export type LinkListDto = components["schemas"]["LinkList"];
export type LinkDetailsInput = components["schemas"]["LinkDetailsInput"];
export type HighlightInput = components["schemas"]["HighlightInput"];
export type VideoHighlightDto = components["schemas"]["VideoHighlight"];

export type LinkProps = {
    link: LinkDto;
}

export type LinkRowProps = LinkProps & {
    /** When the link was loaded from the backend (ms). The refresh cooldown counts from here. */
    fetchedAt: number;
    isDeleting: boolean;
    isRefreshing: boolean;
    refreshError: string | null;
    isSavingDetails: boolean;
    detailsError: string | null;
    onDelete: () => void;
    onRefresh: () => void;
    onSaveDetails: (details: LinkDetailsInput, onSuccess: () => void) => void;
};

export type AlbumDto = components["schemas"]["Album"];
export type AlbumTrackDto = components["schemas"]["AlbumTrack"];
export type AlbumStatus = components["schemas"]["AlbumStatus"];
export type ReleaseType = components["schemas"]["ReleaseType"];
export type CreateAlbumRequest = components["schemas"]["CreateAlbumRequest"];
export type AlbumUpdateInput = components["schemas"]["AlbumUpdateInput"];
export type ReleaseDto = components["schemas"]["Release"];
