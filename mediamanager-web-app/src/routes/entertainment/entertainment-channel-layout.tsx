import { CircleAlert } from "lucide-react";
import { Navigate, Outlet, useLocation, useParams } from "react-router";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useEntertainmentChannels } from "@/hooks/useEntertainment";
import { useVideos } from "@/hooks/useVideos";
import { channelSegment, findChannelBySegment } from "@/lib/channel-segment";
import { entertainmentChannelPath } from "@/lib/entertainment-paths";
import type { ChannelContext } from "./channel-context";

/** Loads the channel of the URL and its videos for every page below "/entertainment/:channel". */
export function EntertainmentChannelLayout() {
    const { channel: urlSegment = "" } = useParams<{ channel: string }>();
    const { pathname } = useLocation();
    const { data: channels = [], isPending: channelsPending } = useEntertainmentChannels();
    const { data: videos = [], isPending: videosPending } = useVideos();

    if (channelsPending || videosPending) {
        return (
            <div className="space-y-3" role="status" aria-label="Loading channel">
                <Skeleton className="h-8 w-1/2" />
                <Skeleton className="h-28 rounded-xl" />
                <Skeleton className="h-14 rounded-xl" />
            </div>
        );
    }

    const channel = findChannelBySegment(channels, urlSegment);
    if (!channel) {
        return <EmptyState icon={CircleAlert} title="Channel not found" />;
    }

    const segment = channelSegment(channel, channels);
    if (urlSegment === String(channel.id) && segment !== urlSegment) {
        // Opened by its id: show the name in the URL, and keep the part behind it (a year, a video).
        const rest = pathname.split("/").slice(3).map((part) => `/${part}`).join("");
        return <Navigate to={entertainmentChannelPath(segment) + rest} replace />;
    }

    const context: ChannelContext = {
        channel,
        segment,
        videos: videos.filter((video) => video.entertainmentChannelId === channel.id),
    };
    return <Outlet context={context} />;
}
