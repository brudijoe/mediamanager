import { useState } from "react";
import { useParams } from "react-router";
import { format } from "date-fns";
import { CircleAlert } from "lucide-react";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { EmptyState } from "@/components/common/empty-state";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { Card } from "@/components/ui/card";
import { EARLIER_SEGMENT } from "@/lib/entertainment-paths";
import { parseIsoDate } from "@/lib/format-date";
import { groupSeenVideos, type SeenPeriod } from "@/lib/seen-videos";
import type { VideoDto } from "@/types/types";
import { PeriodMeta, SeenVideoRows } from "./components/seen-video-rows";
import { channelParents, useChannelContext } from "./channel-context";
import { periodLabel } from "./period-label";

/** One month: its rating is visible while closed, so the closed boxes show how the year went. */
function MonthBox({ channelId, month, startsOpen }: { channelId: number; month: SeenPeriod<VideoDto>; startsOpen: boolean }) {
    const [open, setOpen] = useState(startsOpen);
    const name = format(parseIsoDate(`${month.key}-01`), "MMMM");

    return (
        <CollapsibleBox
            title={name}
            meta={<PeriodMeta period={month} />}
            label={`${name} videos (${month.videos.length})`}
            open={open}
            onOpenChange={setOpen}
        >
            <SeenVideoRows channelId={channelId} videos={month.videos} label={`Videos seen in ${name}`} />
        </CollapsibleBox>
    );
}

/** "/entertainment/3/2027": the videos seen in one year by month, or all from before the date was saved. */
export function EntertainmentYearPage() {
    const { channel, videos } = useChannelContext();
    const { year: yearParam = "" } = useParams<{ year: string }>();
    const yearKey = yearParam === EARLIER_SEGMENT ? null : yearParam;
    const year = groupSeenVideos(videos, "year").find((item) => item.key === yearKey);
    const label = periodLabel(yearKey);

    let content;
    if (!year) {
        content = <EmptyState icon={CircleAlert} title={`No videos seen in ${label}`} />;
    } else if (yearKey === null) {
        content = (
            <Card className="p-2">
                <SeenVideoRows channelId={channel.id} videos={year.videos} label="Videos seen earlier" />
            </Card>
        );
    } else {
        // Grouped over all years, so January is compared with the months before it.
        const months = groupSeenVideos(videos, "month").filter((month) => month.key?.startsWith(`${yearKey}-`));
        content = months.map((month, index) => (
            <MonthBox key={month.key} channelId={channel.id} month={month} startsOpen={index === 0} />
        ));
    }

    return (
        <div className="space-y-3">
            {/* One wrapper, so the hidden title adds no gap above the breadcrumb. */}
            <div>
                <h1 className="sr-only">{`${channel.name} videos: ${label}`}</h1>
                <DetailBreadcrumb parents={channelParents(channel)} current={label} />
            </div>
            {content}
        </div>
    );
}
