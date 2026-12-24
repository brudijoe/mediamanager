import { slugify, yearSegment } from "@/lib/slug";

type Channel = { id: number; name: string };

/**
 * The channel's part of the URL: its name like an artist's, e.g. "behaind". Its id when the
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

/** The channel of a URL. An id works, too: links from outside Entertainment only know that. */
export function findChannelBySegment<T extends Channel>(channels: T[], segment: string): T | undefined {
    return channels.find((channel) => channelSegment(channel, channels) === slugify(segment))
        ?? channels.find((channel) => String(channel.id) === segment);
}

/**
 * URL of a channel of Entertainment, e.g. "/entertainment/behaind". With the id it leads to the
 * same page, which then shows the name in the URL.
 */
export function entertainmentChannelPath(segment: string | number): string {
    return `/entertainment/${encodeURIComponent(segment)}`;
}

/** URL of the videos published in one year, e.g. "/entertainment/behaind/2027". */
export function entertainmentYearPath(segment: string | number, year: string): string {
    return `${entertainmentChannelPath(segment)}/${yearSegment(year)}`;
}

/** URL of a video below its channel, e.g. "/entertainment/behaind/videos/21". */
export function entertainmentVideoPath(segment: string | number, videoId: number): string {
    return `${entertainmentChannelPath(segment)}/videos/${videoId}`;
}
