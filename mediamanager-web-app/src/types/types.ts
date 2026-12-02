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
    isDeleting: boolean;
    isRefreshing: boolean;
    refreshError: string | null;
    isSavingDetails: boolean;
    detailsError: string | null;
    onDelete: () => void;
    onRefresh: () => void;
    onSaveDetails: (details: LinkDetailsInput, onSuccess: () => void) => void;
};