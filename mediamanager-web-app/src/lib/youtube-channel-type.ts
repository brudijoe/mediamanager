import type { ArtistWithMembersDto, YouTubeChannelDto } from "@/api/artists";

export type YouTubeChannelType = YouTubeChannelDto["type"];

/** The channel types in the order the dialog and the channels tab show them. */
export const YOUTUBE_CHANNEL_TYPE_ITEMS: { label: string; value: YouTubeChannelType }[] = [
    { label: "Official", value: "official" },
    { label: "Member", value: "member" },
    { label: "Fan", value: "fan" },
];

export function youtubeChannelTypeLabel(type: YouTubeChannelType): string {
    const item = YOUTUBE_CHANNEL_TYPE_ITEMS.find((candidate) => candidate.value === type);
    return item?.label ?? type;
}

/** Official channels first, then member and fan channels; the API sorts by name within. */
export function sortChannelsByType(channels: YouTubeChannelDto[]): YouTubeChannelDto[] {
    const order = YOUTUBE_CHANNEL_TYPE_ITEMS.map((item) => item.value);
    return [...channels].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
}

/**
 * The picture of the artist's official channel, shown in the artist list so an
 * artist is easier to spot. Fan and member channels are not the artist itself.
 */
export function officialChannelImageFile(artist: ArtistWithMembersDto): string | null {
    const officialWithPicture = artist.youtubeChannels.find(
        (channel) => channel.type === "official" && channel.imageFile,
    );
    return officialWithPicture?.imageFile ?? null;
}
