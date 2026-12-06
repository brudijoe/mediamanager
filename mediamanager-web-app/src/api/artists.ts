import type { components } from "@/api/generated/openapi";

export type ArtistDto = components["schemas"]["Artist"];
export type ArtistListDto = components["schemas"]["ArtistList"];
export type ArtistWithMembersDto = components["schemas"]["ArtistWithMembers"];
export type MemberDto = components["schemas"]["Member"];
export type YouTubeChannelDto = components["schemas"]["YouTubeChannel"];

export type ArtistInput = {
    name: string;
    genre: string | null;
    gender?: 'female' | 'male' | 'mixed';
    status?: 'active' | 'disbanded';
};

export type YouTubeChannelInput = {
    url: string;
};

async function getYouTubeChannelError(response: Response, fallback: string): Promise<string> {
    const body = await response.text();
    if (body) {
        try {
            const result: unknown = JSON.parse(body);
            if (
                typeof result === "object" &&
                result !== null &&
                "error" in result &&
                typeof result.error === "string"
            ) {
                return result.error;
            }
        } catch (error) {
            if (!(error instanceof SyntaxError)) {
                throw error;
            }
        }
    }

    return fallback;
}

export async function fetchArtists(): Promise<ArtistWithMembersDto[]> {
    const response = await fetch("/api/artists");
    if (!response.ok) {
        throw new Error(`Failed to load artists (${response.status})`);
    }

    const result = await response.json() as ArtistListDto;
    return result.artists;
}

export async function createArtist(input: ArtistInput): Promise<ArtistDto> {
    const response = await fetch("/api/artists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
    });

    if (!response.ok) {
        if (response.status === 400 || response.status === 409 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new Error(result.error);
        }
        throw new Error(`Failed to create artist (${response.status})`);
    }

    return response.json() as Promise<ArtistDto>;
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
            throw new Error(result.error);
        }
        throw new Error(`Failed to update artist (${response.status})`);
    }

    return response.json() as Promise<ArtistDto>;
}

export async function deleteArtist(id: number): Promise<void> {
    const response = await fetch(`/api/artists/${id}`, { method: "DELETE" });

    if (!response.ok) {
        if (response.status === 404 || response.status === 409 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new Error(result.error);
        }
        throw new Error(`Failed to delete artist (${response.status})`);
    }
}

export async function createMember(input: {
    artistId: number;
    name: string;
    status: "active" | "former";
    aliases: string[];
}): Promise<MemberDto> {
    const { artistId, ...body } = input;
    const response = await fetch(`/api/artists/${artistId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });

    if (!response.ok) {
        if (response.status === 400 || response.status === 404 || response.status === 409 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new Error(result.error);
        }
        throw new Error(`Failed to add member (${response.status})`);
    }

    return response.json() as Promise<MemberDto>;
}

export async function updateMember(input: {
    id: number;
    name: string;
    status: "active" | "former";
    aliases: string[];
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
            throw new Error(result.error);
        }
        throw new Error(`Failed to update member (${response.status})`);
    }

    return response.json() as Promise<MemberDto>;
}

export async function deleteMember(id: number): Promise<void> {
    const response = await fetch(`/api/members/${id}`, { method: "DELETE" });

    if (!response.ok) {
        if (response.status === 404 || response.status === 409 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new Error(result.error);
        }
        throw new Error(`Failed to delete member (${response.status})`);
    }
}

export async function createYouTubeChannel(input: YouTubeChannelInput & { artistId: number }): Promise<YouTubeChannelDto> {
    const { artistId, ...body } = input;
    const response = await fetch(`/api/artists/${artistId}/youtube-channels`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });

    if (!response.ok) {
        throw new Error(await getYouTubeChannelError(
            response,
            `Failed to add YouTube channel (${response.status})`,
        ));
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
        throw new Error(await getYouTubeChannelError(
            response,
            `Failed to update YouTube channel (${response.status})`,
        ));
    }

    return response.json() as Promise<YouTubeChannelDto>;
}

export async function deleteYouTubeChannel(id: number): Promise<void> {
    const response = await fetch(`/api/artists/youtube-channels/${id}`, { method: "DELETE" });

    if (!response.ok) {
        throw new Error(await getYouTubeChannelError(
            response,
            `Failed to delete YouTube channel (${response.status})`,
        ));
    }
}
