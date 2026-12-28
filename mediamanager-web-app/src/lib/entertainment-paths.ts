import { yearSegment } from "@/lib/slug";

/**
 * URL of a channel of Entertainment, e.g. "/entertainment/behaind" (`channelSegment`). With the id it
 * leads to the same page, which then shows the name in the URL.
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
