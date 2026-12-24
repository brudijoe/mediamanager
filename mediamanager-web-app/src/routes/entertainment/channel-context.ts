import { useOutletContext } from "react-router";
import type { EntertainmentChannelDto } from "@/api/entertainment";
import type { BreadcrumbParent } from "@/components/layout/detail-breadcrumb";
import { entertainmentChannelPath } from "@/lib/entertainment-paths";
import type { VideoDto } from "@/types/types";

/** What `EntertainmentChannelLayout` hands to the pages below a channel. */
export type ChannelContext = {
    channel: EntertainmentChannelDto;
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
export function channelParents(channel: EntertainmentChannelDto): BreadcrumbParent[] {
    return [entertainmentParent, { label: channel.name, to: entertainmentChannelPath(channel.id) }];
}
