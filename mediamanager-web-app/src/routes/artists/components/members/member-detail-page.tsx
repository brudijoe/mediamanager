import { useParams, useOutletContext } from "react-router";
import { Card } from "@/components/ui/card";
import { useLinks } from "@/hooks/useLinks";
import type { ArtistWithMembersDto } from "@/api/artists";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";

/**
 * Member detail page - shows a single member and their highlights across all videos.
 * This is for /artists/:artistId/members/:memberId
 */
export function MemberDetailPage() {
    const { artistId, memberId } = useParams<{
        artistId: string;
        memberId: string;
    }>();
    const { artist } = useOutletContext<{ artist: ArtistWithMembersDto }>();
    const { data: links = [] } = useLinks();

    const [expandedYears, setExpandedYears] = useState<Record<number, boolean>>({});

    if (!artistId || !memberId) {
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
        highlight: any;
        video: any;
        year: number;
    }> = [];

    links.forEach((link) => {
        const highlights = link.highlights || [];
        highlights.forEach((highlight) => {
            if (highlight.members?.some((m: any) => m.id === member.id)) {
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
                                <div
                                    className="cursor-pointer flex items-center justify-between"
                                    onClick={() =>
                                        setExpandedYears((prev) => ({
                                            ...prev,
                                            [year]: !prev[year],
                                        }))
                                    }
                                >
                                    <h4 className="font-semibold">
                                        {year} ({yearHighlights.length} highlights)
                                    </h4>
                                    {isExpanded ? (
                                        <ChevronUp className="h-4 w-4" />
                                    ) : (
                                        <ChevronDown className="h-4 w-4" />
                                    )}
                                </div>

                                {isExpanded && (
                                    <div className="pt-4 space-y-3">
                                        {yearHighlights.map((item) => (
                                            <div
                                                key={item.highlight.id}
                                                className="text-sm p-3 bg-muted/50 rounded space-y-2"
                                            >
                                                <div className="font-medium">{item.video.title}</div>
                                                {item.highlight.description && (
                                                    <p className="text-xs text-muted-foreground">
                                                        {item.highlight.description}
                                                    </p>
                                                )}
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs text-muted-foreground">
                                                        Position: {item.highlight.positionSeconds}s
                                                    </span>
                                                    <a
                                                        href={item.video.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-xs text-blue-600 hover:underline"
                                                    >
                                                        Watch
                                                    </a>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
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
