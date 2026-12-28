import { entertainmentChannelPath } from "@/lib/entertainment-paths";
import { artistPath, slugify } from "@/lib/slug";

type Channel = { id: number; name: string };

/**
 * The channel's part of a URL: its name like an artist's, e.g. "behaind". Its id when the
 * name has no letters, or when another channel has the same one (YouTube allows that).
 */
export function channelSegment(channel: Channel, channels: Channel[]): string {
    const slug = slugify(channel.name);
    const isShared = channels.some((other) => other.id !== channel.id && slugify(other.name) === slug);
    if (slug === "" || isShared) {
        return String(channel.id);
    }
    return slug;
}

/**
 * The channel of a URL. An id works, too: old links only know that. So does a name shared by two
 * channels, because `subscribedChannelPath` does not know the others: it leads to the first one.
 */
export function findChannelBySegment<T extends Channel>(channels: T[], segment: string): T | undefined {
    return channels.find((channel) => channelSegment(channel, channels) === slugify(segment))
        ?? channels.find((channel) => String(channel.id) === segment)
        ?? channels.find((channel) => slugify(channel.name) === slugify(segment));
}

/** URL of an artist's channel, e.g. "/artists/nmixx/channels/nmixx". */
export function channelPath(artist: { name: string; youtubeChannels: Channel[] }, channelId: number): string {
    const channel = artist.youtubeChannels.find((item) => item.id === channelId);
    // Just added and not loaded yet: the id leads to the same page.
    const segment = channel ? channelSegment(channel, artist.youtubeChannels) : String(channelId);
    return `${artistPath(artist.name, "channels")}/${encodeURIComponent(segment)}`;
}

/** The same for a channel known only by its name and artist (its subscription, a new video); without an artist it is one of Entertainment. */
export function subscribedChannelPath(channelName: string, artistName: string | undefined): string {
    const segment = slugify(channelName);
    if (artistName === undefined) {
        return entertainmentChannelPath(segment);
    }
    return `${artistPath(artistName, "channels")}/${encodeURIComponent(segment)}`;
}
