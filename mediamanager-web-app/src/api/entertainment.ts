import { api, request } from "@/api/client";
import type { components } from "@/api/generated/openapi";

export type EntertainmentChannelDto = components["schemas"]["EntertainmentChannelWithRating"];
/** The answer to adding or changing a channel; its rating comes with the reloaded list. */
type SavedEntertainmentChannelDto = components["schemas"]["EntertainmentChannel"];
export type EntertainmentChannelStatus = components["schemas"]["EntertainmentChannelStatus"];

export async function fetchEntertainmentChannels(): Promise<EntertainmentChannelDto[]> {
    const result = await request(api.GET("/entertainment-channels"), "Failed to load channels");
    return result.channels;
}

export function createEntertainmentChannel(url: string): Promise<SavedEntertainmentChannelDto> {
    return request(api.POST("/entertainment-channels", { body: { url } }), "Failed to add channel");
}

export function updateEntertainmentChannel({ id, status }: { id: number; status: EntertainmentChannelStatus }): Promise<SavedEntertainmentChannelDto> {
    return request(api.PATCH("/entertainment-channels/{id}", { params: { path: { id } }, body: { status } }), "Failed to save channel");
}

export async function deleteEntertainmentChannel(id: number): Promise<void> {
    await request(api.DELETE("/entertainment-channels/{id}", { params: { path: { id } } }), "Failed to delete channel");
}
