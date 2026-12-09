import { useState } from "react";
import { CirclePlay } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { CopyLinkButton } from "@/components/common/copy-link-button";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { groupByPublishedYear } from "@/lib/published-year";
import type { LinkDto } from "@/types/types";
import { VideoSummary } from "../videos/video-summary";

function videoCountLabel(count: number) {
    if (count === 1) {
        return "1 video";
    }
    return `${count} videos`;
}

/** "Videos by Year" section of the keyword page. Looks like "Highlights by Year" below it. */
export function KeywordVideosByYear({ videos }: { videos: LinkDto[] }) {
    const [expandedYears, setExpandedYears] = useState<Record<string, boolean>>({});
    const groups = groupByPublishedYear(videos, (video) => video.publishedAt);

    return (
        <section className="space-y-3">
            <h2 className="text-xl font-semibold">Videos by Year</h2>
            {groups.map(({ year, items: yearVideos }) => (
                <CollapsibleBox
                    key={year}
                    title={year}
                    meta={videoCountLabel(yearVideos.length)}
                    label={`${year} videos (${yearVideos.length})`}
                    open={expandedYears[year] ?? false}
                    onOpenChange={(open) => setExpandedYears((prev) => ({ ...prev, [year]: open }))}
                >
                    <ul className="grid gap-2">
                        {yearVideos.map((video) => (
                            <li key={video.id} className="flex min-w-0 items-center justify-between gap-3 rounded-lg border p-3">
                                <VideoSummary link={video} />
                                <div className="flex shrink-0 items-center gap-1">
                                    <CopyLinkButton url={video.url} title={video.title} variant="ghost" />
                                    <DialogOpenYouTubeLink url={video.url}>
                                        {(openDialog) => (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon-sm"
                                                aria-label={`Open ${video.title || "video"} on YouTube`}
                                                title="Open on YouTube"
                                                onClick={() => openDialog()}
                                            >
                                                <CirclePlay aria-hidden="true" />
                                            </Button>
                                        )}
                                    </DialogOpenYouTubeLink>
                                </div>
                            </li>
                        ))}
                    </ul>
                </CollapsibleBox>
            ))}
        </section>
    );
}
