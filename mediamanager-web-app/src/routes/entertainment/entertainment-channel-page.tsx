import { useState } from "react";
import { useNavigate } from "react-router";
import { Video } from "lucide-react";
import { ChannelMediaCard } from "@/components/common/channel-media-card";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { DetailRow } from "@/components/common/detail-card";
import { EmptyState } from "@/components/common/empty-state";
import { LinkBox } from "@/components/common/link-box";
import { RatingBadge } from "@/components/common/rating-badge";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { entertainmentYearPath } from "@/lib/entertainment-paths";
import { KeywordBadges } from "@/routes/artists/components/videos/keyword-badges";
import { groupByPublishedYear } from "@/lib/published-year";
import { averageRating, isSeen } from "@/lib/seen-videos";
import { DeleteChannelButton } from "./components/delete-channel-button";
import { SeenVideoRows, SeenVideosMeta } from "./components/seen-video-rows";
import { channelPageParents, useChannelContext } from "./channel-context";
import { topicsOf, useTopicNames } from "./topics";

/** "/entertainment/behaind": one channel with its seen videos, all together and by year. */
export function EntertainmentChannelPage() {
    const { channel, segment, videos } = useChannelContext();
    const { topicNames } = useTopicNames();
    const navigate = useNavigate();
    const [allOpen, setAllOpen] = useState(false);

    const seenVideos = videos.filter(isSeen);

    let content = <EmptyState icon={Video} color="videos" title="No seen videos yet" />;
    if (seenVideos.length > 0) {
        content = (
            <>
                <CollapsibleBox
                    title="All videos"
                    meta={<SeenVideosMeta videos={seenVideos} />}
                    label={`All videos (${seenVideos.length})`}
                    open={allOpen}
                    onOpenChange={setAllOpen}
                >
                    <SeenVideoRows channelSegment={segment} videos={seenVideos} label={`All ${channel.name} videos`} />
                </CollapsibleBox>
                {groupByPublishedYear(seenVideos, (video) => video.publishedAt).map(({ year, items }) => (
                    <LinkBox
                        key={year}
                        title={year}
                        meta={<SeenVideosMeta videos={items} />}
                        label={`${year} videos (${items.length})`}
                        to={entertainmentYearPath(segment, year)}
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
                <DetailRow label="Rating"><RatingBadge rating={averageRating(seenVideos)} /></DetailRow>
                <DetailRow label="Topics"><KeywordBadges artistName={null} keywords={topicsOf(seenVideos, topicNames)} /></DetailRow>
            </ChannelMediaCard>
            {content}
        </div>
    );
}
