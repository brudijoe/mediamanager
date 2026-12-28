import type { HiddenVideoDto, SeriesSuggestionDto, SubscribableChannelDto, SubscriptionDto } from "@/api/subscriptions";
import type { VideoDto } from "@/types/types";
import { http } from "./http";
import { storedImagesHandler } from "./images";
import { makeNewVideo } from "./new-videos";

/** A subscription with the default rules. */
export function makeSubscription(overrides: Partial<SubscriptionDto> = {}): SubscriptionDto {
    return {
        series: [],
        everythingElse: "length",
        minSeconds: 300,
        maxSeconds: 3000,
        hiddenCount: 0,
        lastCheckedAt: "2026-12-28T08:00:00.000Z",
        lastCheckFailed: false,
        ...overrides,
    };
}

/** A saved channel, not subscribed: tripleS official, unless overridden. */
export function makeSubscribableChannel(overrides: Partial<SubscribableChannelDto> = {}): SubscribableChannelDto {
    return {
        youtubeChannelId: "UCtriples",
        name: "tripleS official",
        url: "https://www.youtube.com/@triplescosmos/videos",
        imageFile: null,
        artists: [{ id: 4, name: "tripleS", channelType: "official" }],
        subscription: null,
        ...overrides,
    };
}

export function makeHiddenVideo(overrides: Partial<HiddenVideoDto> = {}): HiddenVideoDto {
    return { ...makeNewVideo(overrides), reason: "too-short", seriesName: null, ...overrides };
}

type SubscriptionBackendOptions = {
    hiddenVideos?: HiddenVideoDto[];
    suggestions?: SeriesSuggestionDto[];
    /** The titles in which a text is searched for "Matches 4 of 30 videos". */
    titles?: string[];
    /** Like the real one, videos saved there are no longer hidden ones. */
    videoBackend?: { readonly videos: VideoDto[] };
};

/** A fake backend that remembers subscriptions and rules. It does not apply the rules: that is tested in the real one. */
export function createSubscriptionBackend(
    initialChannels: SubscribableChannelDto[],
    { hiddenVideos = [], suggestions = [], titles = [], videoBackend }: SubscriptionBackendOptions = {},
) {
    let channels = [...initialChannels];

    function find(youtubeChannelId: string) {
        return channels.find((channel) => channel.youtubeChannelId === youtubeChannelId);
    }

    function setSubscription(youtubeChannelId: string, subscription: SubscriptionDto | null) {
        channels = channels.map((channel) =>
            (channel.youtubeChannelId === youtubeChannelId ? { ...channel, subscription } : channel));
    }

    const handlers = [
        storedImagesHandler,
        http.get("/subscriptions", ({ response }) => response(200).json({ channels })),

        http.post("/subscriptions", async ({ request, response }) => {
            const { youtubeChannelId } = await request.json();
            const channel = find(youtubeChannelId);
            if (!channel) {
                return response(404).json({ error: "This channel is not saved." });
            }
            const subscription = channel.subscription ?? makeSubscription();
            setSubscription(youtubeChannelId, subscription);
            return response(201).json(subscription);
        }),

        http.put("/subscriptions/{youtubeChannelId}", async ({ params, request, response }) => {
            const subscription = find(params.youtubeChannelId)?.subscription;
            if (!subscription) {
                return response(404).json({ error: "This channel is not subscribed to." });
            }
            const saved = { ...subscription, ...await request.json() };
            setSubscription(params.youtubeChannelId, saved);
            return response(200).json(saved);
        }),

        http.get("/subscriptions/{youtubeChannelId}/matches", ({ query, response }) => {
            const text = query.get("text") ?? "";
            return response(200).json({
                matchCount: titles.filter((title) => title.toLowerCase().includes(text.toLowerCase())).length,
                videoCount: titles.length,
            });
        }),

        http.delete("/subscriptions/{youtubeChannelId}", ({ params, response }) => {
            setSubscription(params.youtubeChannelId, null);
            return response(204).empty();
        }),

        http.get("/subscriptions/{youtubeChannelId}/hidden-videos", ({ response }) => response(200).json({
            videos: hiddenVideos.filter((video) => !videoBackend?.videos.some((saved) => saved.url === video.url)),
        })),

        http.get("/subscriptions/{youtubeChannelId}/series-suggestions", ({ response }) => response(200).json({ suggestions })),
    ];

    return {
        handlers,
        get channels() {
            return channels;
        },
    };
}
