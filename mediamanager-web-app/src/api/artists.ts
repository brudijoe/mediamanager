import { AlreadyAddedError, ApiError } from "@/api/api-error";
import type { components } from "@/api/generated/openapi";

export type ArtistDto = components["schemas"]["Artist"];
export type ArtistListDto = components["schemas"]["ArtistList"];
export type ArtistWithMembersDto = components["schemas"]["ArtistWithMembers"];
export type MemberDto = components["schemas"]["Member"];
export type MemberWithGroupsDto = components["schemas"]["MemberWithGroups"];
export type OtherGroupDto = components["schemas"]["OtherGroup"];
export type YouTubeChannelDto = components["schemas"]["YouTubeChannel"];

export type ArtistInput = {
    name: string;
    type?: 'group' | 'band' | 'solo';
    gender?: 'female' | 'male' | 'mixed';
    status?: 'active' | 'disbanded';
};

export type YouTubeChannelInput = components["schemas"]["YouTubeChannelInput"];

// The backend answers errors with { error: "…" }, a duplicate also with the saved channel's id.
async function youtubeChannelError(response: Response, fallback: string): Promise<ApiError> {
    const body = await response.text();
    if (body) {
        try {
            const result = JSON.parse(body) as { error?: unknown; channelId?: unknown };
            if (typeof result.error === "string") {
                if (response.status === 409 && typeof result.channelId === "number") {
                    return new AlreadyAddedError(result.error, result.channelId);
                }
                return new ApiError(result.error, response.status);
            }
        } catch (error) {
            if (!(error instanceof SyntaxError)) {
                throw error;
            }
        }
    }

    return new ApiError(fallback, response.status);
}

export async function fetchArtists(): Promise<ArtistWithMembersDto[]> {
    const response = await fetch("/api/artists");
    if (!response.ok) {
        throw new ApiError(`Failed to load artists (${response.status})`, response.status);
    }

    const result = await response.json() as ArtistListDto;
    return result.artists;
}

export async function updateArtist({ id, ...input }: ArtistInput & { id: number }): Promise<ArtistDto> {
    const response = await fetch(`/api/artists/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
    });

    if (!response.ok) {
        if (response.status === 400 || response.status === 404 || response.status === 409 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new ApiError(result.error, response.status);
        }
        throw new ApiError(`Failed to update artist (${response.status})`, response.status);
    }

    return response.json() as Promise<ArtistDto>;
}

export async function updateMember(input: {
    id: number;
    name: string;
    status: "active" | "former";
    aliases: string[];
    /** null removes the picture; the backend downloads a new link once. */
    imageSourceUrl: string | null;
    /** Avatar focus in percent; left out when the picture is new, so the backend uses its default. */
    imageFocusX?: number;
    imageFocusY?: number;
}): Promise<MemberDto> {
    const { id, ...body } = input;
    const response = await fetch(`/api/members/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });

    if (!response.ok) {
        if (response.status === 400 || response.status === 404 || response.status === 409 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new ApiError(result.error, response.status);
        }
        throw new ApiError(`Failed to update member (${response.status})`, response.status);
    }

    return response.json() as Promise<MemberDto>;
}

export async function createYouTubeChannel(input: YouTubeChannelInput & { artistId: number }): Promise<YouTubeChannelDto> {
    const { artistId, ...body } = input;
    const response = await fetch(`/api/artists/${artistId}/youtube-channels`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });

    if (!response.ok) {
        throw await youtubeChannelError(response, `Failed to add YouTube channel (${response.status})`);
    }

    return response.json() as Promise<YouTubeChannelDto>;
}

export async function updateYouTubeChannel(input: YouTubeChannelInput & { id: number }): Promise<YouTubeChannelDto> {
    const { id, ...body } = input;
    const response = await fetch(`/api/artists/youtube-channels/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });

    if (!response.ok) {
        throw await youtubeChannelError(response, `Failed to update YouTube channel (${response.status})`);
    }

    return response.json() as Promise<YouTubeChannelDto>;
}

export async function deleteYouTubeChannel(id: number): Promise<void> {
    const response = await fetch(`/api/artists/youtube-channels/${id}`, { method: "DELETE" });

    if (!response.ok) {
        throw await youtubeChannelError(response, `Failed to delete YouTube channel (${response.status})`);
    }
}
