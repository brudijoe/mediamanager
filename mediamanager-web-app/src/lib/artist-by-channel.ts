import type { ArtistWithMembersDto } from "@/api/artists";

/**
 * The artist whose saved YouTube channel uploaded the video, to preselect it.
 * Matches by channel name, because we store the channel URL (often an @handle)
 * and the video only knows the channel ID. Returns nothing when no artist or
 * more than one artist has a channel with this name.
 */
export function findArtistByChannelName<Artist extends Pick<ArtistWithMembersDto, "youtubeChannels">>(
    artists: Artist[],
    channelName: string | null,
): Artist | undefined {
    if (!channelName) {
        return undefined;
    }
    const name = channelName.trim().toLocaleLowerCase();
    const matches = artists.filter((artist) =>
        artist.youtubeChannels.some((channel) => channel.name.trim().toLocaleLowerCase() === name));
    if (matches.length !== 1) {
        return undefined;
    }
    return matches[0];
}
