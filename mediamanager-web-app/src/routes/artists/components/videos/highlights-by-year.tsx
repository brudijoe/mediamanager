import { useState } from "react";
import { CirclePlay } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { formatYouTubeTimestamp, youtubeUrlAtTimestamp } from "@/lib/youtube-timestamp";
import { groupByPublishedYear } from "@/lib/published-year";
import type { LinkDto, VideoHighlightDto } from "@/types/types";
import { HighlightDetails } from "./highlight-details";

export type HighlightWithVideo = {
    highlight: VideoHighlightDto;
    video: LinkDto;
};

function highlightCountLabel(count: number) {
    if (count === 1) {
        return "1 highlight";
    }
    return `${count} highlights`;
}

/**
 * "Highlights by Year" section, shared by the member and the keyword page.
 * Years start collapsed, so even long lists only render their year headers at first.
 */
export function HighlightsByYear({ items }: { items: HighlightWithVideo[] }) {
    const [expandedYears, setExpandedYears] = useState<Record<string, boolean>>({});
    const groups = groupByPublishedYear(items, (item) => item.video.publishedAt);

    return (
        <section className="space-y-3">
            <h2 className="text-xl font-semibold">Highlights by Year</h2>
            {groups.map(({ year, items: yearItems }) => (
                <CollapsibleBox
                    key={year}
                    title={year}
                    meta={highlightCountLabel(yearItems.length)}
                    label={`${year} highlights (${yearItems.length})`}
                    open={expandedYears[year] ?? false}
                    onOpenChange={(open) => setExpandedYears((prev) => ({ ...prev, [year]: open }))}
                >
                    <ul className="grid gap-2">
                        {yearItems.map((item) => (
                            <li key={item.highlight.id} className="rounded-lg border p-3">
                                {/* items-center: the play button has no label above it, so top alignment looks off. */}
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <HighlightDetails highlight={item.highlight} videoArtistName={item.video.artistName} />
                                    <DialogOpenYouTubeLink
                                        url={youtubeUrlAtTimestamp(item.video.url, item.highlight.positionSeconds)}
                                    >
                                        {(openDialog) => (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon-sm"
                                                aria-label={`Open ${item.highlight.description} at ${formatYouTubeTimestamp(item.highlight.positionSeconds)} on YouTube`}
                                                title="Play on YouTube"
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
