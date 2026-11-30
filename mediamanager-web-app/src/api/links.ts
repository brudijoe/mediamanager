import type { LinkDto, LinkListDto } from "@/types/types";

export async function fetchLinks(): Promise<LinkDto[]> {
    const response = await fetch("/links");

    if (!response.ok) {
        throw new Error(`Failed to load links (${response.status})`);
    }

    const result = await response.json() as LinkListDto;
    return result.links;
}

export async function createLink(input: {
    url: string;
    artistId: number;
    isCollaboration: boolean;
    memberIds: number[];
}): Promise<LinkDto> {
    const response = await fetch("/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
    });

    if (!response.ok) {
        if (response.status === 400 || response.status === 404 || response.status === 409 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new Error(result.error);
        }

        throw new Error(`Failed to save video (${response.status})`);
    }

    return response.json() as Promise<LinkDto>;
}

export async function deleteLink(id: number): Promise<void> {
    const response = await fetch(`/links/${id}`, {
        method: "DELETE",
    });

    if (!response.ok) {
        throw new Error(`Failed to delete link (${response.status})`);
    }
}

export async function refreshLinkMetadata(id: number): Promise<void> {
    const response = await fetch(`/links/${id}/refresh`, {
        method: "POST",
    });

    if (!response.ok) {
        if (response.status === 404 || response.status === 502 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new Error(result.error);
        }

        throw new Error(`Failed to refresh video metadata (${response.status})`);
    }
}