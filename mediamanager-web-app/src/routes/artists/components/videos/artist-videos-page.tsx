import { useState } from "react";
import { useOutletContext } from "react-router";
import { Video } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { useLinks } from "@/hooks/useLinks";
import type { ArtistWithMembersDto } from "@/api/artists";
import { compareYearsNewestFirst, getPublishedYear } from "@/lib/published-year";
import { ArtistVideosTable } from "./artist-videos-table";
import { useDeleteLink, useUpdateLinkDetails, useSaveVideoHighlight, useDeleteVideoHighlight } from "@/hooks/useLinks";

/**
 * Artist Videos Page.
 * Shows all "watched" videos for this artist, organized by year.
 * URL: /artists/:artistSlug/videos
 */
function videoCountLabel(count: number) {
    if (count === 1) {
        return "1 video";
    }
    return `${count} videos`;
}

export function ArtistVideosPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: links = [] } = useLinks();
    const [expandedYears, setExpandedYears] = useState<Set<string>>(() => new Set());
    
    const deleteLinkMutation = useDeleteLink();
    const updateLinkMutation = useUpdateLinkDetails();
    const saveHighlightMutation = useSaveVideoHighlight();
    const deleteHighlightMutation = useDeleteVideoHighlight();
    const videosByYear = new Map<string, typeof links>();

    links
        .filter((link) => link.artistId === artist.id && link.status === "watched")
        .forEach((link) => {
            const year = getPublishedYear(link.publishedAt);
            if (!videosByYear.has(year)) {
                videosByYear.set(year, []);
            }
            videosByYear.get(year)!.push(link);
        });

    const years = Array.from(videosByYear.keys()).sort(compareYearsNewestFirst);

    return (
        <div className="space-y-6">
            {years.length > 0 ? (
                <div className="space-y-3">
                    {years.map((year) => {
                        const videosInYear = videosByYear.get(year) || [];
                        const yearId = `${artist.id}-${year}`;
                        const isExpanded = expandedYears.has(yearId);

                        return (
                            <CollapsibleBox
                                key={yearId}
                                title={year}
                                meta={videoCountLabel(videosInYear.length)}
                                label={`${year} videos (${videosInYear.length})`}
                                open={isExpanded}
                                onOpenChange={(open) => {
                                    const next = new Set(expandedYears);
                                    if (open) next.add(yearId);
                                    else next.delete(yearId);
                                    setExpandedYears(next);
                                }}
                            >
                                <ArtistVideosTable
                                    artistName={artist.name}
                                    artistMembers={artist.members}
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
                            </CollapsibleBox>
                        );
                    })}
                </div>
            ) : (
                <EmptyState icon={Video} title={`No watched videos found for ${artist.name}`} />
            )}
        </div>
    );
}
