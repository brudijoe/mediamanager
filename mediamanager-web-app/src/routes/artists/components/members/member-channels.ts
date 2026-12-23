import type { ArtistWithMembersDto, YouTubeChannelDto } from "@/api/artists";

/** The artist's channels that this member runs, alone or with others. */
export function memberChannelsOf(artist: ArtistWithMembersDto, memberId: number): YouTubeChannelDto[] {
    return artist.youtubeChannels.filter((channel) => channel.memberIds.includes(memberId));
}

/** "1 channel" or "2 channels", as the member list and the member page show it. */
export function channelCountLabel(count: number): string {
    if (count === 1) {
        return "1 channel";
    }
    return `${count} channels`;
}
