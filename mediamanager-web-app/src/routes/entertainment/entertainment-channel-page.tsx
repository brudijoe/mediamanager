import { useState } from "react";
import { useNavigate } from "react-router";
import { Video } from "lucide-react";
import { AverageRating } from "@/components/common/average-rating";
import { ChannelMediaCard } from "@/components/common/channel-media-card";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { DetailRow } from "@/components/common/detail-card";
import { EmptyState } from "@/components/common/empty-state";
import { LinkBox } from "@/components/common/link-box";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { entertainmentYearPath } from "@/lib/entertainment-paths";
import { averageRating, groupSeenVideos, isSeen } from "@/lib/seen-videos";
import { DeleteChannelButton } from "./components/delete-channel-button";
import { PeriodMeta, SeenVideoRows } from "./components/seen-video-rows";
import { channelPageParents, useChannelContext } from "./channel-context";
import { periodLabel } from "./period-label";

/** "/entertainment/3": one channel, and how its rating developed over the years. */
export function EntertainmentChannelPage() {
    const { channel, videos } = useChannelContext();
    const navigate = useNavigate();
    const [allOpen, setAllOpen] = useState(false);

    const seenVideos = videos.filter(isSeen);
    // All years together, so there is no change to show.
    const allTime = { videos: seenVideos, rating: averageRating(seenVideos), change: null };

    let content = <EmptyState icon={Video} color="videos" title="No seen videos yet" />;
    if (seenVideos.length > 0) {
        content = (
            <>
                <CollapsibleBox
                    title="All videos"
                    meta={<PeriodMeta period={allTime} />}
                    label={`All videos (${seenVideos.length})`}
                    open={allOpen}
                    onOpenChange={setAllOpen}
                >
                    <SeenVideoRows channelId={channel.id} videos={seenVideos} label={`All ${channel.name} videos`} />
                </CollapsibleBox>
                {groupSeenVideos(seenVideos, "year").map((year) => (
                    <LinkBox
                        key={periodLabel(year.key)}
                        title={periodLabel(year.key)}
                        meta={<PeriodMeta period={year} />}
                        label={`${periodLabel(year.key)} videos (${year.videos.length})`}
                        to={entertainmentYearPath(channel.id, year.key)}
                    />
                ))}
            </>
        );
    }

    return (
        <div className="space-y-3">
            <DetailBreadcrumb parents={channelPageParents} current={channel.name} />
            <ChannelMediaCard
                channel={channel}
                actions={<DeleteChannelButton channel={channel} onDeleted={() => navigate("/entertainment", { replace: true })} />}
            >
                <DetailRow label="Rating"><AverageRating period={allTime} /></DetailRow>
            </ChannelMediaCard>
            {content}
        </div>
    );
}
