/** Video list of a channel that was seen before the date was saved (ADR 0033). */
export const EARLIER_SEGMENT = "earlier";

/** URL of a channel of Entertainment, e.g. "/entertainment/3". By id, because names may repeat. */
export function entertainmentChannelPath(channelId: number): string {
    return `/entertainment/${channelId}`;
}

/** URL of the videos seen in one year, e.g. "/entertainment/3/2027"; null = seen before the date was saved. */
export function entertainmentYearPath(channelId: number, year: string | null): string {
    return `${entertainmentChannelPath(channelId)}/${year ?? EARLIER_SEGMENT}`;
}

/** URL of a video below its channel, e.g. "/entertainment/3/videos/21". */
export function entertainmentVideoPath(channelId: number, videoId: number): string {
    return `${entertainmentChannelPath(channelId)}/videos/${videoId}`;
}
