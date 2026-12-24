import { useOutletContext } from "react-router";
import type { EntertainmentChannelDto } from "@/api/entertainment";
import type { BreadcrumbParent } from "@/components/layout/detail-breadcrumb";
import { entertainmentChannelPath, entertainmentYearPath } from "@/lib/entertainment-paths";
import { getPublishedYear } from "@/lib/published-year";
import type { VideoDto } from "@/types/types";

/** What `EntertainmentChannelLayout` hands to the pages below a channel. */
export type ChannelContext = {
    channel: EntertainmentChannelDto;
    /** The channel's part of the URL, e.g. "behaind". */
    segment: string;
    /** All videos of the channel, also those not seen yet. */
    videos: VideoDto[];
};

export function useChannelContext(): ChannelContext {
    return useOutletContext<ChannelContext>();
}

const entertainmentParent: BreadcrumbParent = { label: "Entertainment", to: "/entertainment" };

/** "Entertainment": above a channel's page. */
export const channelPageParents: BreadcrumbParent[] = [entertainmentParent];

/** "Entertainment › BeHaind": above the pages of a channel. */
export function channelParents({ channel, segment }: ChannelContext): BreadcrumbParent[] {
    return [entertainmentParent, { label: channel.name, to: entertainmentChannelPath(segment) }];
}

/** "Entertainment › BeHaind › 2027": above a video, like below an artist. */
export function videoParents(context: ChannelContext, video: VideoDto): BreadcrumbParent[] {
    const year = getPublishedYear(video.publishedAt);
    return [...channelParents(context), { label: year, to: entertainmentYearPath(context.segment, year) }];
}
