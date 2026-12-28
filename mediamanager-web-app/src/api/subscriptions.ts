import { api, request } from "@/api/client";
import type { components } from "@/api/generated/openapi";

/** A saved channel that can be subscribed to; `subscription` is null while it is not. */
export type SubscribableChannelDto = components["schemas"]["SubscribableChannel"];
export type SubscriptionDto = components["schemas"]["Subscription"];
export type SubscriptionRulesDto = components["schemas"]["SubscriptionRules"];
export type SeriesRuleDto = components["schemas"]["SeriesRule"];
export type HiddenVideoDto = components["schemas"]["HiddenVideo"];
export type SeriesSuggestionDto = components["schemas"]["SeriesSuggestionList"]["suggestions"][number];

export async function fetchSubscribableChannels(): Promise<SubscribableChannelDto[]> {
    const result = await request(api.GET("/subscriptions"), "Failed to load subscriptions");
    return result.channels;
}

export function subscribe(youtubeChannelId: string): Promise<SubscriptionDto> {
    return request(api.POST("/subscriptions", { body: { youtubeChannelId } }), "Failed to subscribe");
}

export async function unsubscribe(youtubeChannelId: string): Promise<void> {
    await request(
        api.DELETE("/subscriptions/{youtubeChannelId}", { params: { path: { youtubeChannelId } } }),
        "Failed to unsubscribe",
    );
}

type SaveRulesInput = { youtubeChannelId: string; rules: SubscriptionRulesDto };

export function saveSubscriptionRules({ youtubeChannelId, rules }: SaveRulesInput): Promise<SubscriptionDto> {
    return request(
        api.PUT("/subscriptions/{youtubeChannelId}", { params: { path: { youtubeChannelId } }, body: rules }),
        "Failed to save rules",
    );
}

export async function fetchHiddenVideos(youtubeChannelId: string): Promise<HiddenVideoDto[]> {
    const result = await request(
        api.GET("/subscriptions/{youtubeChannelId}/hidden-videos", { params: { path: { youtubeChannelId } } }),
        "Failed to load hidden videos",
    );
    return result.videos;
}

export async function fetchSeriesSuggestions(youtubeChannelId: string): Promise<SeriesSuggestionDto[]> {
    const result = await request(
        api.GET("/subscriptions/{youtubeChannelId}/series-suggestions", { params: { path: { youtubeChannelId } } }),
        "Failed to load suggestions",
    );
    return result.suggestions;
}

/** How many of the channel's videos have this text in the title. */
export function fetchSeriesMatches(youtubeChannelId: string, text: string): Promise<components["schemas"]["SeriesMatches"]> {
    return request(
        api.GET("/subscriptions/{youtubeChannelId}/matches", { params: { path: { youtubeChannelId }, query: { text } } }),
        "Failed to count the videos",
    );
}
