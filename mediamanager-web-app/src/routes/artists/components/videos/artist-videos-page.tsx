import { useState } from "react";
import { useOutletContext } from "react-router";
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useLinks } from "@/hooks/useLinks";
import type { ArtistWithMembersDto } from "@/api/artists";
import { ArtistVideosTable } from "./artist-videos-table";
import { useDeleteLink, useUpdateLinkDetails, useSaveVideoHighlight, useDeleteVideoHighlight } from "@/hooks/useLinks";

/**
 * Artist Videos Page.
 * Shows all "watched" videos for this artist, organized by year with filtering.
 * URL: /artists/:artistSlug/videos
 */
export function ArtistVideosPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: links = [] } = useLinks();
    const [filterText, setFilterText] = useState("");
    const [expandedYears, setExpandedYears] = useState<Set<string>>(() => new Set());
    
    const deleteLinkMutation = useDeleteLink();
    const updateLinkMutation = useUpdateLinkDetails();
    const saveHighlightMutation = useSaveVideoHighlight();
    const deleteHighlightMutation = useDeleteVideoHighlight();
    const videosByYear = new Map<string, typeof links>();

    links
        .filter((link) => link.artistId === artist.id && link.status === "watched")
        .forEach((link) => {
            const year = link.publishedAt?.slice(0, 4) ?? "Unknown year";
            if (!videosByYear.has(year)) {
                videosByYear.set(year, []);
            }
            videosByYear.get(year)!.push(link);
        });

    // Sort years in descending order
    const years = Array.from(videosByYear.keys()).sort((first, second) => {
        if (first === "Unknown year") return 1;
        if (second === "Unknown year") return -1;
        return second.localeCompare(first);
    });

    // Filter videos based on search text
    const filteredVideosByYear = new Map<string, typeof links>();
    years.forEach((year) => {
        const videosInYear = videosByYear.get(year) || [];
        const filtered = videosInYear.filter((link) => {
            const searchLower = filterText.toLowerCase();
            return (
                (link.title?.toLowerCase() ?? "").includes(searchLower) ||
                (link.channelName?.toLowerCase() ?? "").includes(searchLower) ||
                (link.description?.toLowerCase() ?? "").includes(searchLower)
            );
        });
        if (filtered.length > 0) {
            filteredVideosByYear.set(year, filtered);
        }
    });

    const filteredYears = Array.from(filteredVideosByYear.keys());

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold mb-2">Videos</h2>
                <p className="text-muted-foreground mb-4">
                    Browse {artist.name}'s watched videos organized by year
                </p>
            </div>

            {/* Filter input */}
            <div className="relative">
                <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                    type="search"
                    aria-label="Filter videos"
                    placeholder="Filter videos by title, channel, or description..."
                    value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                    className="pl-9"
                />
            </div>

            {filteredYears.length > 0 ? (
                <div className="space-y-3">
                    {filteredYears.map((year) => {
                        const videosInYear = filteredVideosByYear.get(year) || [];
                        const yearId = `${artist.id}-${year}`;
                        const isExpanded = expandedYears.has(yearId);

                        return (
                            <Collapsible
                                key={yearId}
                                open={isExpanded}
                                onOpenChange={(open) => {
                                    const next = new Set(expandedYears);
                                    if (open) next.add(yearId);
                                    else next.delete(yearId);
                                    setExpandedYears(next);
                                }}
                                className="rounded-lg border p-4"
                            >
                                <CollapsibleTrigger
                                    render={
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            className="w-full justify-between px-2.5"
                                            aria-label={`${year} videos (${videosInYear.length})`}
                                        />
                                    }
                                >
                                    <span className="text-lg font-semibold">{year}</span>
                                    <span className="flex items-center gap-2">
                                        <span className="text-sm text-muted-foreground">
                                            {videosInYear.length} {videosInYear.length === 1 ? "video" : "videos"}
                                        </span>
                                        {isExpanded ? (
                                            <ChevronUp className="h-4 w-4" aria-hidden="true" />
                                        ) : (
                                            <ChevronDown className="h-4 w-4" aria-hidden="true" />
                                        )}
                                    </span>
                                </CollapsibleTrigger>

                                <CollapsibleContent className="pt-4">
                                    <ArtistVideosTable
                                        artistName={artist.name}
                                        year={year}
                                        links={videosInYear}
                                        pendingLinkId={deleteLinkMutation.isPending
                                            ? deleteLinkMutation.variables
                                            : undefined}
                                        errorLinkId={deleteLinkMutation.variables}
                                        deleteError={deleteLinkMutation.error?.message}
                                        updatePendingLinkId={updateLinkMutation.isPending
                                            ? updateLinkMutation.variables?.id
                                            : undefined}
                                        updateErrorLinkId={updateLinkMutation.variables?.id}
                                        updateError={updateLinkMutation.error?.message}
                                        saveHighlightPendingLinkId={saveHighlightMutation.isPending
                                            ? saveHighlightMutation.variables?.linkId
                                            : undefined}
                                        saveHighlightPendingId={saveHighlightMutation.isPending
                                            ? saveHighlightMutation.variables?.highlightId
                                            : undefined}
                                        saveHighlightErrorLinkId={saveHighlightMutation.variables?.linkId}
                                        saveHighlightErrorId={saveHighlightMutation.variables?.highlightId}
                                        saveHighlightError={saveHighlightMutation.error?.message}
                                        deleteHighlightPendingLinkId={deleteHighlightMutation.isPending
                                            ? deleteHighlightMutation.variables?.linkId
                                            : undefined}
                                        deleteHighlightPendingId={deleteHighlightMutation.isPending
                                            ? deleteHighlightMutation.variables?.highlightId
                                            : undefined}
                                        deleteHighlightErrorLinkId={deleteHighlightMutation.variables?.linkId}
                                        deleteHighlightErrorId={deleteHighlightMutation.variables?.highlightId}
                                        deleteHighlightError={deleteHighlightMutation.error?.message}
                                        onDelete={(id, onSuccess) => deleteLinkMutation.mutate(
                                            id,
                                            { onSuccess },
                                        )}
                                        onUpdate={(id, details, onSuccess) => updateLinkMutation.mutate(
                                            { id, details },
                                            { onSuccess },
                                        )}
                                        onSaveHighlight={(linkId, highlightId, highlight, onSuccess) =>
                                            saveHighlightMutation.mutate(
                                                { linkId, highlightId, highlight },
                                                { onSuccess },
                                            )}
                                        onDeleteHighlight={(linkId, highlightId, onSuccess) =>
                                            deleteHighlightMutation.mutate(
                                                { linkId, highlightId },
                                                { onSuccess },
                                            )}
                                    />
                                </CollapsibleContent>
                            </Collapsible>
                        );
                    })}
                </div>
            ) : (
                <Card className="p-8 text-center">
                    <p className="text-muted-foreground">
                        {filterText
                            ? "No videos match your filter"
                            : `No watched videos found for ${artist.name}`}
                    </p>
                </Card>
            )}
        </div>
    );
}
