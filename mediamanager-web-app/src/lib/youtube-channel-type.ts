import type { YouTubeChannelDto } from "@/api/artists";

export type YouTubeChannelType = YouTubeChannelDto["type"];

/** The channel types in the order the dialog and the channels tab show them. */
export const YOUTUBE_CHANNEL_TYPE_ITEMS: { label: string; value: YouTubeChannelType }[] = [
    { label: "Official", value: "official" },
    { label: "Music", value: "music" },
    { label: "Member", value: "member" },
    { label: "Fan", value: "fan" },
];

export function youtubeChannelTypeLabel(type: YouTubeChannelType): string {
    const item = YOUTUBE_CHANNEL_TYPE_ITEMS.find((candidate) => candidate.value === type);
    return item?.label ?? type;
}

/** Official channels first, then music, member and fan channels; the API sorts by name within. */
export function sortChannelsByType(channels: YouTubeChannelDto[]): YouTubeChannelDto[] {
    const order = YOUTUBE_CHANNEL_TYPE_ITEMS.map((item) => item.value);
    return [...channels].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
}
