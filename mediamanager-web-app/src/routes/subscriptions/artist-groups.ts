import type { SubscribableChannelDto } from "@/api/subscriptions";
import { compareNames } from "@/lib/compare-names";
import { YOUTUBE_CHANNEL_TYPE_ITEMS, type YouTubeChannelType } from "@/lib/youtube-channel-type";

export type ArtistGroup = {
    artistId: number;
    name: string;
    /** With the kind of channel it is for this artist. */
    channels: Array<{ channel: SubscribableChannelDto; type: YouTubeChannelType }>;
};

const typeOrder = YOUTUBE_CHANNEL_TYPE_ITEMS.map((item) => item.value);

/**
 * The channels below their artist, by name: an artist is easier to remember than the names of its fan
 * channels. A channel of two artists is below both; one of Entertainment is left out.
 */
export function groupByArtist(channels: SubscribableChannelDto[]): ArtistGroup[] {
    const groups = new Map<number, ArtistGroup>();

    for (const channel of channels) {
        for (const artist of channel.artists) {
            const group = groups.get(artist.id) ?? { artistId: artist.id, name: artist.name, channels: [] };
            group.channels.push({ channel, type: artist.channelType });
            groups.set(artist.id, group);
        }
    }

    for (const group of groups.values()) {
        // The official channel first; the backend sorts by name within a type.
        group.channels.sort((a, b) => typeOrder.indexOf(a.type) - typeOrder.indexOf(b.type));
    }
    return [...groups.values()].sort((a, b) => compareNames(a.name, b.name));
}

function matches(name: string, search: string): boolean {
    return name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
}

export function searchChannels(channels: SubscribableChannelDto[], search: string): SubscribableChannelDto[] {
    return channels.filter((channel) => matches(channel.name, search));
}

/** The artist's name finds all its channels, a channel's name only this one. Artists without a match are left out. */
export function searchArtists(groups: ArtistGroup[], search: string): ArtistGroup[] {
    return groups
        .map((group) => {
            if (matches(group.name, search)) {
                return group;
            }
            return { ...group, channels: group.channels.filter(({ channel }) => matches(channel.name, search)) };
        })
        .filter((group) => group.channels.length > 0);
}
