import { useParams, useOutletContext, Link } from "react-router";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLinks } from "@/hooks/useLinks";
import type { ArtistWithMembersDto } from "@/api/artists";
import type { LinkDto, VideoHighlightDto } from "@/types/types";
import { ChevronDown, ChevronUp, CirclePlay } from "lucide-react";
import { useState } from "react";
import { getArtistSlug } from "@/lib/slug";
import { formatYouTubeTimestamp, youtubeUrlAtTimestamp } from "@/lib/youtube-timestamp";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { HighlightDetails } from "../videos/highlight-details";

/**
 * Member detail page - shows a single member and their highlights across all videos.
 * This is for /artists/:artistSlug/members/:memberId
 */
export function MemberDetailPage() {
    const { memberId } = useParams<{
        memberId: string;
    }>();
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: links = [] } = useLinks();
    const artistSlug = getArtistSlug(artist.name);

    const [expandedYears, setExpandedYears] = useState<Record<number, boolean>>({});

    if (!memberId) {
        return <div className="text-center py-8">Invalid parameters</div>;
    }

    const member = artist.members.find((m) => m.id === Number(memberId));

    if (!member) {
        return (
            <Card className="p-8 text-center">
                <p className="text-muted-foreground">Member not found</p>
            </Card>
        );
    }

    // Find all highlights featuring this member
    const memberHighlights: Array<{
        highlight: VideoHighlightDto;
        video: LinkDto;
        year: number;
    }> = [];

    links.forEach((link) => {
        const highlights = link.highlights || [];
        highlights.forEach((highlight) => {
            if (highlight.members.some((m) => m.id === member.id)) {
                const year = new Date(link.updatedAt).getFullYear();
                memberHighlights.push({
                    highlight,
                    video: link,
                    year,
                });
            }
        });
    });

    // Group highlights by year
    const highlightsByYear = new Map<number, typeof memberHighlights>();
    memberHighlights.forEach((item) => {
        if (!highlightsByYear.has(item.year)) {
            highlightsByYear.set(item.year, []);
        }
        highlightsByYear.get(item.year)!.push(item);
    });

    const sortedYears = Array.from(highlightsByYear.keys()).sort((a, b) => b - a);

    return (
        <div className="space-y-6">
            {/* Member Details */}
            <Card className="p-6">
                <div className="space-y-4">
                    <div>
                        <h2 className="text-2xl font-bold">{member.name}</h2>
                        {member.status && (
                            <span
                                className={`inline-block mt-2 px-3 py-1 rounded text-sm font-medium ${
                                    member.status === "active"
                                        ? "bg-green-100 text-green-800"
                                        : "bg-gray-100 text-gray-800"
                                }`}
                            >
                                {member.status === "active" ? "Active" : "Former"}
                            </span>
                        )}
                    </div>

                    {member.aliases && member.aliases.length > 0 && (
                        <div>
                            <p className="text-sm font-semibold text-muted-foreground">Aliases:</p>
                            <div className="flex flex-wrap gap-2 mt-1">
                                {member.aliases.map((alias) => (
                                    <span
                                        key={alias}
                                        className="text-xs bg-secondary/50 text-secondary-foreground rounded px-2 py-1"
                                    >
                                        {alias}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="text-sm text-muted-foreground">
                        <p>Total highlights: {memberHighlights.length}</p>
                    </div>
                </div>
            </Card>

            {/* Highlights by Year */}
            {sortedYears.length > 0 ? (
                <div className="space-y-3">
                    <h3 className="text-lg font-semibold">Highlights by Year</h3>
                    {sortedYears.map((year) => {
                        const isExpanded = expandedYears[year];
                        const yearHighlights = highlightsByYear.get(year) || [];

                        return (
                            <Card key={year} className="p-4">
                                <button
                                    type="button"
                                    className="flex w-full cursor-pointer items-center justify-between text-left"
                                    aria-expanded={isExpanded ?? false}
                                    onClick={() =>
                                        setExpandedYears((prev) => ({
                                            ...prev,
                                            [year]: !prev[year],
                                        }))
                                    }
                                >
                                    <span className="font-semibold">
                                        {year} ({yearHighlights.length} highlights)
                                    </span>
                                    {isExpanded ? (
                                        <ChevronUp className="h-4 w-4" />
                                    ) : (
                                        <ChevronDown className="h-4 w-4" />
                                    )}
                                </button>

                                {isExpanded && (
                                    <ul className="grid gap-2 pt-4">
                                        {yearHighlights.map((item) => (
                                            <li
                                                key={item.highlight.id}
                                                className="rounded-lg border p-3"
                                            >
                                                <div className="flex flex-wrap items-start justify-between gap-3">
                                                    <HighlightDetails
                                                        highlight={item.highlight}
                                                        description={(
                                                            <>
                                                                <span>{item.highlight.description}</span>
                                                                <Link
                                                                    to={`/artists/${artistSlug}/videos_by_year/${item.year}/${item.video.id}/highlights/${item.highlight.id}`}
                                                                    className="block text-xs text-muted-foreground hover:underline"
                                                                >
                                                                    {item.video.title || "View highlight"}
                                                                </Link>
                                                            </>
                                                        )}
                                                    />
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
                                )}
                            </Card>
                        );
                    })}
                </div>
            ) : (
                <Card className="p-6 text-center">
                    <p className="text-muted-foreground">
                        No highlights featuring this member yet
                    </p>
                </Card>
            )}
        </div>
    );
}
