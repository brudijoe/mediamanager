import { useParams, useOutletContext } from "react-router";
import { Button } from "@/components/ui/button";
import { useLinks } from "@/hooks/useLinks";
import type { ArtistWithMembersDto } from "@/api/artists";
import type { LinkDto, VideoHighlightDto } from "@/types/types";
import { CircleAlert, CirclePlay, Sparkles } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { useState } from "react";
import { formatYouTubeTimestamp, youtubeUrlAtTimestamp } from "@/lib/youtube-timestamp";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { HighlightDetails } from "../videos/highlight-details";
import { MemberHeader } from "./member-header";
import { slugify } from "@/lib/slug";
import { compareYearsNewestFirst, getPublishedYear } from "@/lib/published-year";

function highlightCountLabel(count: number) {
    if (count === 1) {
        return "1 highlight";
    }
    return `${count} highlights`;
}

/**
 * Member detail page - shows a single member and their highlights across all videos.
 * This is for /artists/:artistSlug/members/:memberSlug
 */
export function MemberDetailPage() {
    const { memberSlug } = useParams<{
        memberSlug: string;
    }>();
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: links = [] } = useLinks();
    const [expandedYears, setExpandedYears] = useState<Record<string, boolean>>({});

    if (!memberSlug) {
        return <EmptyState icon={CircleAlert} title="Invalid parameters" />;
    }

    // Member names are unique per artist, so the slug identifies the member.
    const member = artist.members.find((m) => slugify(m.name) === slugify(memberSlug));

    if (!member) {
        return <EmptyState icon={CircleAlert} title="Member not found" />;
    }

    // Find all highlights featuring this member
    const memberHighlights: Array<{
        highlight: VideoHighlightDto;
        video: LinkDto;
        year: string;
    }> = [];

    links.forEach((link) => {
        const highlights = link.highlights || [];
        highlights.forEach((highlight) => {
            if (highlight.members.some((m) => m.id === member.id)) {
                const year = getPublishedYear(link.publishedAt);
                memberHighlights.push({
                    highlight,
                    video: link,
                    year,
                });
            }
        });
    });

    // A member counts as "in" a video when they are tagged on the video or on one of its highlights.
    const memberVideos = links.filter((link) => {
        const taggedOnVideo = link.members.some((m) => m.id === member.id);
        const taggedOnHighlight = memberHighlights.some((item) => item.video.id === link.id);
        return taggedOnVideo || taggedOnHighlight;
    });

    // Group highlights by year
    const highlightsByYear = new Map<string, typeof memberHighlights>();
    memberHighlights.forEach((item) => {
        if (!highlightsByYear.has(item.year)) {
            highlightsByYear.set(item.year, []);
        }
        highlightsByYear.get(item.year)!.push(item);
    });

    const sortedYears = Array.from(highlightsByYear.keys()).sort(compareYearsNewestFirst);

    return (
        <div className="space-y-6">
            <MemberHeader
                artist={artist}
                member={member}
                videoCount={memberVideos.length}
                highlightCount={memberHighlights.length}
            />

            {/* Highlights by Year */}
            {sortedYears.length > 0 ? (
                <div className="space-y-3">
                    <h2 className="text-xl font-semibold">Highlights by Year</h2>
                    {sortedYears.map((year) => {
                        const isExpanded = expandedYears[year] ?? false;
                        const yearHighlights = highlightsByYear.get(year) || [];

                        return (
                            <CollapsibleBox
                                key={year}
                                title={year}
                                meta={highlightCountLabel(yearHighlights.length)}
                                label={`${year} highlights (${yearHighlights.length})`}
                                open={isExpanded}
                                onOpenChange={(open) =>
                                    setExpandedYears((prev) => ({ ...prev, [year]: open }))
                                }
                            >
                                <ul className="grid gap-2">
                                    {yearHighlights.map((item) => (
                                        <li
                                            key={item.highlight.id}
                                            className="rounded-lg border p-3"
                                        >
                                            {/* items-center: the play button has no label above it, so top alignment looks off. */}
                                            <div className="flex flex-wrap items-center justify-between gap-3">
                                                <HighlightDetails highlight={item.highlight} />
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
                        );
                    })}
                </div>
            ) : (
                <EmptyState icon={Sparkles} title="No highlights featuring this member yet" />
            )}
        </div>
    );
}
