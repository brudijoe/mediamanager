import type { EntertainmentChannelDto } from "@/api/entertainment";
import { http } from "./http";
import { storedImagesHandler } from "./images";

/** A channel of Entertainment as the backend returns it: BeHaind, unless overridden. */
export function makeEntertainmentChannel(overrides: Partial<EntertainmentChannelDto> = {}): EntertainmentChannelDto {
    return {
        id: 3,
        name: "BeHaind",
        url: "https://www.youtube.com/@BeHaind/videos",
        youtubeChannelId: "UCBeHaindChannelId",
        imageFile: null,
        status: "active",
        rating: null,
        createdAt: "2026-12-24T10:00:00.000Z",
        updatedAt: "2026-12-24T10:00:00.000Z",
        ...overrides,
    };
}

/** A fake backend that remembers added, changed and deleted channels, like `createKeywordBackend`. */
export function createEntertainmentBackend(initialChannels: EntertainmentChannelDto[]) {
    let channels = [...initialChannels];

    const handlers = [
        http.get("/entertainment-channels", ({ response }) => response(200).json({ channels })),
        storedImagesHandler,

        http.post("/entertainment-channels", async ({ request, response }) => {
            const { url } = await request.json();
            const existing = channels.find((channel) => channel.url === url);
            if (existing) {
                return response(409).json({ error: "This YouTube channel has already been added.", channelId: existing.id });
            }
            const channel = makeEntertainmentChannel({ id: channels.length + 100, name: "New channel", url });
            channels = [...channels, channel];
            return response(201).json(channel);
        }),

        http.patch("/entertainment-channels/{id}", async ({ params, request, response }) => {
            const { status } = await request.json();
            const channel = channels.find((item) => item.id === Number(params.id));
            if (!channel) {
                return response(404).json({ error: "YouTube channel not found." });
            }
            const savedChannel = { ...channel, status };
            channels = channels.map((item) => (item.id === channel.id ? savedChannel : item));
            return response(200).json(savedChannel);
        }),

        http.delete("/entertainment-channels/{id}", ({ params, response }) => {
            channels = channels.filter((channel) => channel.id !== Number(params.id));
            return response(204).empty();
        }),
    ];

    return {
        handlers,
        get channels() {
            return channels;
        },
    };
}
