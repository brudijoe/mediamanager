import { CircleAlert } from "lucide-react";
import { Outlet, useParams } from "react-router";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useEntertainmentChannels } from "@/hooks/useEntertainment";
import { useVideos } from "@/hooks/useVideos";
import type { ChannelContext } from "./channel-context";

/** Loads the channel of the URL and its videos for every page below "/entertainment/:channelId". */
export function EntertainmentChannelLayout() {
    const { channelId } = useParams<{ channelId: string }>();
    const { data: channels = [], isPending: channelsPending } = useEntertainmentChannels();
    const { data: videos = [], isPending: videosPending } = useVideos();

    if (channelsPending || videosPending) {
        return (
            <div className="space-y-3" role="status" aria-label="Loading channel">
                <Skeleton className="h-8 w-1/2" />
                <Skeleton className="h-40 rounded-xl" />
                <Skeleton className="h-14 rounded-xl" />
            </div>
        );
    }

    const channel = channels.find((item) => item.id === Number(channelId));
    if (!channel) {
        return <EmptyState icon={CircleAlert} title="Channel not found" />;
    }

    const context: ChannelContext = {
        channel,
        videos: videos.filter((video) => video.entertainmentChannelId === channel.id),
    };
    return <Outlet context={context} />;
}
