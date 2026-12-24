import { useNavigate, useParams } from "react-router";
import { CircleAlert } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { entertainmentChannelPath } from "@/lib/entertainment-paths";
import { VideoDetails } from "@/routes/artists/components/videos/video-details";
import { channelParents, useChannelContext } from "./channel-context";

/** "/entertainment/3/videos/21": the same video page as below an artist, also for videos without one. */
export function EntertainmentVideoPage() {
    const { channel, videos } = useChannelContext();
    const { videoId } = useParams<{ videoId: string }>();
    const navigate = useNavigate();
    const video = videos.find((item) => item.id === Number(videoId));

    if (!video) {
        return <EmptyState icon={CircleAlert} title="Video not found" />;
    }

    return (
        <VideoDetails
            video={video}
            parents={channelParents(channel)}
            showArtist
            onDeleted={() => navigate(entertainmentChannelPath(channel.id), { replace: true })}
        />
    );
}
