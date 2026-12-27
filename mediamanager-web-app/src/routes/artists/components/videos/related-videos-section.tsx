import { Link2 } from "lucide-react";
import { StatusSection } from "@/components/layout/status-board";
import { Card } from "@/components/ui/card";
import { useVideos } from "@/hooks/useVideos";
import type { VideoDto } from "@/types/types";
import { otherGroupVideoIds, pickVideos } from "./pick-videos";
import { RelatedVideosDialog } from "./related-videos-dialog";
import { VideoRowList } from "./video-row-list";

/**
 * Below the video on its page: the videos it belongs together with, e.g. the other episodes (ADR 0051).
 * Without the video itself, which is right above. Most videos have none, so then there is only the
 * button and no empty box.
 */
export function RelatedVideos({ video }: { video: VideoDto }) {
    const { data: videos = [] } = useVideos();
    const relatedVideos = pickVideos(videos, otherGroupVideoIds(video));

    if (relatedVideos.length === 0) {
        return <RelatedVideosDialog video={video} videos={videos} />;
    }

    // Only named in the rows when they differ, like in the lists of an artist's page.
    let artistName: string | undefined;
    if (relatedVideos.every((item) => item.artistId === video.artistId)) {
        artistName = video.artistName ?? undefined;
    }

    return (
        <StatusSection title="Related videos" icon={<Link2 aria-hidden="true" className="size-4 text-section-videos" />}>
            <Card className="p-2">
                <VideoRowList
                    label="Related videos"
                    artistName={artistName}
                    videos={relatedVideos}
                    order="given"
                />
            </Card>
            <RelatedVideosDialog video={video} videos={videos} />
        </StatusSection>
    );
}
