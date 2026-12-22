import { api, request } from "@/api/client";
import type { components } from "@/api/generated/openapi";

export type ArtistDto = components["schemas"]["Artist"];
export type ArtistWithMembersDto = components["schemas"]["ArtistWithMembers"];
export type MemberDto = components["schemas"]["Member"];
export type MemberWithGroupsDto = components["schemas"]["MemberWithGroups"];
export type OtherGroupDto = components["schemas"]["OtherGroup"];
export type YouTubeChannelDto = components["schemas"]["YouTubeChannel"];
export type ArtistInput = components["schemas"]["ArtistInput"];
export type YouTubeChannelInput = components["schemas"]["YouTubeChannelInput"];

export async function fetchArtists(): Promise<ArtistWithMembersDto[]> {
    const result = await request(api.GET("/artists"), "Failed to load artists");
    return result.artists;
}

export function updateArtist({ id, ...input }: ArtistInput & { id: number }): Promise<ArtistDto> {
    return request(api.PATCH("/artists/{id}", { params: { path: { id } }, body: input }), "Failed to update artist");
}

export function updateMember(input: {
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
    return request(api.PATCH("/members/{id}", { params: { path: { id } }, body }), "Failed to update member");
}

export function createYouTubeChannel(input: YouTubeChannelInput & { artistId: number }): Promise<YouTubeChannelDto> {
    const { artistId, ...body } = input;
    return request(
        api.POST("/artists/{artistId}/youtube-channels", { params: { path: { artistId } }, body }),
        "Failed to add YouTube channel",
    );
}

export function updateYouTubeChannel(input: YouTubeChannelInput & { id: number }): Promise<YouTubeChannelDto> {
    const { id, ...body } = input;
    return request(
        api.PATCH("/artists/youtube-channels/{id}", { params: { path: { id } }, body }),
        "Failed to update YouTube channel",
    );
}

export async function deleteYouTubeChannel(id: number): Promise<void> {
    await request(
        api.DELETE("/artists/youtube-channels/{id}", { params: { path: { id } } }),
        "Failed to delete YouTube channel",
    );
}
