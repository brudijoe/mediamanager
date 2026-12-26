import type { ArtistWithMembersDto } from "@/api/artists";

/** The artist with this saved channel, e.g. a video's `artistChannelId`. */
export function findChannelOwner(artists: ArtistWithMembersDto[], artistChannelId: number | null): ArtistWithMembersDto | undefined {
    return artists.find((artist) => artist.youtubeChannels.some((channel) => channel.id === artistChannelId));
}
