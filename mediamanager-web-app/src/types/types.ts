import type { components } from "@/api/generated/openapi";

export type LinkDto = components["schemas"]["Link"];
export type LinkListDto = components["schemas"]["LinkList"];

export type LinkProps = {
    link: LinkDto;
}

export type LinkRowProps = LinkProps & {
    isDeleting: boolean;
    isRefreshing: boolean;
    refreshError: string | null;
    onDelete: () => void;
    onRefresh: () => void;
};