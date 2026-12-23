import type { ArtistWithMembersDto, YouTubeChannelDto } from "@/api/artists";

/** The artist's saved channel with this name, ignoring case. */
export function findChannelByName<Channel extends Pick<YouTubeChannelDto, "name">>(
    channels: Channel[],
    channelName: string,
): Channel | undefined {
    const name = channelName.trim().toLocaleLowerCase();
    return channels.find((channel) => channel.name.trim().toLocaleLowerCase() === name);
}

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
    const matches = artists.filter((artist) => findChannelByName(artist.youtubeChannels, channelName) !== undefined);
    if (matches.length !== 1) {
        return undefined;
    }
    return matches[0];
}
