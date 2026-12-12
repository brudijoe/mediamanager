import { ApiError } from "@/api/api-error";
import type {
    HighlightInput,
    LinkDetailsInput,
    LinkDto,
    LinkListDto,
    VideoHighlightDto,
} from "@/types/types";

export async function fetchLinks(): Promise<LinkDto[]> {
    const response = await fetch("/api/links");

    if (!response.ok) {
        throw new ApiError(`Failed to load links (${response.status})`, response.status);
    }

    const result = await response.json() as LinkListDto;
    return result.links;
}

export async function createLink(input: { url: string }): Promise<LinkDto> {
    const response = await fetch("/api/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
    });

    if (!response.ok) {
        // 429: the backend's shared limit for requests to YouTube is used up.
        if (response.status === 400 || response.status === 404 || response.status === 409 || response.status === 429 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new ApiError(result.error, response.status);
        }

        throw new ApiError(`Failed to save video (${response.status})`, response.status);
    }

    return response.json() as Promise<LinkDto>;
}

export async function updateLinkDetails(input: {
    id: number;
    details: LinkDetailsInput;
}): Promise<void> {
    const { id, details } = input;
    const response = await fetch(`/api/links/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(details),
    });

    if (!response.ok) {
        if (response.status === 400 || response.status === 404 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new ApiError(result.error, response.status);
        }

        throw new ApiError(`Failed to update video details (${response.status})`, response.status);
    }
}

export async function deleteLink(id: number): Promise<void> {
    const response = await fetch(`/api/links/${id}`, {
        method: "DELETE",
    });

    if (!response.ok) {
        throw new ApiError(`Failed to delete link (${response.status})`, response.status);
    }
}

export async function refreshLinkMetadata(id: number): Promise<void> {
    const response = await fetch(`/api/links/${id}/refresh`, {
        method: "POST",
    });

    if (!response.ok) {
        if (response.status === 404 || response.status === 429 || response.status === 502 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new ApiError(result.error, response.status);
        }

        throw new ApiError(`Failed to refresh video metadata (${response.status})`, response.status);
    }
}

export async function saveVideoHighlight(input: {
    linkId: number;
    highlightId?: number;
    highlight: HighlightInput;
}): Promise<VideoHighlightDto> {
    const { linkId, highlightId, highlight } = input;
    const response = await fetch(
        highlightId === undefined
            ? `/api/links/${linkId}/highlights`
            : `/api/links/${linkId}/highlights/${highlightId}`,
        {
            method: highlightId === undefined ? "POST" : "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(highlight),
        },
    );

    if (!response.ok) {
        if (response.status === 400 || response.status === 404 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new ApiError(result.error, response.status);
        }

        throw new ApiError(`Failed to save video highlight (${response.status})`, response.status);
    }

    return response.json() as Promise<VideoHighlightDto>;
}

export async function deleteVideoHighlight(input: {
    linkId: number;
    highlightId: number;
}): Promise<void> {
    const response = await fetch(`/api/links/${input.linkId}/highlights/${input.highlightId}`, {
        method: "DELETE",
    });

    if (!response.ok) {
        throw new ApiError(`Failed to delete video highlight (${response.status})`, response.status);
    }
}