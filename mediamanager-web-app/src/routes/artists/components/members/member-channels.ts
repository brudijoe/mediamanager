import type { ArtistWithMembersDto, YouTubeChannelDto } from "@/api/artists";

/** The artist's channels that this member runs, alone or with others. */
export function memberChannelsOf(artist: ArtistWithMembersDto, memberId: number): YouTubeChannelDto[] {
    return artist.youtubeChannels.filter((channel) => channel.memberIds.includes(memberId));
}
