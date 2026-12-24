import { useParams } from "react-router";
import { CircleAlert } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { Card } from "@/components/ui/card";
import { getPublishedYear } from "@/lib/published-year";
import { isSeen } from "@/lib/seen-videos";
import { yearFromSegment } from "@/lib/slug";
import { SeenVideoRows } from "./components/seen-video-rows";
import { channelParents, useChannelContext } from "./channel-context";

/** "/entertainment/behaind/2027": the seen videos of one year in one list, like an artist's. */
export function EntertainmentYearPage() {
    const context = useChannelContext();
    const { channel, segment, videos } = context;
    const { year: yearParam = "" } = useParams<{ year: string }>();
    const year = yearFromSegment(yearParam);
    const videosInYear = videos.filter((video) => isSeen(video) && getPublishedYear(video.publishedAt) === year);

    let content = <EmptyState icon={CircleAlert} title={`No seen videos from ${year}`} />;
    if (videosInYear.length > 0) {
        content = (
            <Card className="p-2">
                <SeenVideoRows channelSegment={segment} videos={videosInYear} label={`${channel.name} videos from ${year}`} />
            </Card>
        );
    }

    return (
        <div className="space-y-3">
            {/* One wrapper, so the hidden title adds no gap above the breadcrumb. */}
            <div>
                <h1 className="sr-only">{`${channel.name} videos from ${year}`}</h1>
                <DetailBreadcrumb parents={channelParents(context)} current={year} />
            </div>
            {content}
        </div>
    );
}
