import { useNavigate, useParams } from "react-router";
import { CircleAlert } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { entertainmentChannelPath } from "@/lib/entertainment-paths";
import { VideoDetails } from "@/routes/artists/components/videos/video-details";
import { useChannelContext, videoParents } from "./channel-context";

/** "/entertainment/behaind/videos/21": the same video page as below an artist, also for videos without one. */
export function EntertainmentVideoPage() {
    const context = useChannelContext();
    const { videoId } = useParams<{ videoId: string }>();
    const navigate = useNavigate();
    const video = context.videos.find((item) => item.id === Number(videoId));

    if (!video) {
        return <EmptyState icon={CircleAlert} title="Video not found" />;
    }

    return (
        <VideoDetails
            video={video}
            parents={videoParents(context, video)}
            showArtist
            onDeleted={() => navigate(entertainmentChannelPath(context.segment), { replace: true })}
        />
    );
}
