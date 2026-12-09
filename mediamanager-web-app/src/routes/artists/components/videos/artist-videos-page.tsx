import { useState } from "react";
import { useOutletContext } from "react-router";
import { Video } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import {
    useLinks,
    useDeleteLink,
    useUpdateLinkDetails,
    useSaveVideoHighlight,
    useDeleteVideoHighlight,
} from "@/hooks/useLinks";
import type { ArtistWithMembersDto } from "@/api/artists";
import type { LinkDto } from "@/types/types";
import { compareYearsNewestFirst, getPublishedYear } from "@/lib/published-year";
import { ArtistVideosTable } from "./artist-videos-table";

function videoCountLabel(count: number) {
    if (count === 1) {
        return "1 video";
    }
    return `${count} videos`;
}

/**
 * Artist Videos Page.
 * Shows all "watched" videos for this artist: first all of them together, then organized by year.
 * URL: /artists/:artistSlug/videos
 */
export function ArtistVideosPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: links = [] } = useLinks();
    const [expandedBoxes, setExpandedBoxes] = useState<Set<string>>(() => new Set());

    const deleteLinkMutation = useDeleteLink();
    const updateLinkMutation = useUpdateLinkDetails();
    const saveHighlightMutation = useSaveVideoHighlight();
    const deleteHighlightMutation = useDeleteVideoHighlight();

    const watchedVideos = links.filter((link) => link.artistId === artist.id && link.status === "watched");
    const videosByYear = new Map<string, LinkDto[]>();
    watchedVideos.forEach((link) => {
        const year = getPublishedYear(link.publishedAt);
        if (!videosByYear.has(year)) {
            videosByYear.set(year, []);
        }
        videosByYear.get(year)!.push(link);
    });
    const years = Array.from(videosByYear.keys()).sort(compareYearsNewestFirst);

    if (watchedVideos.length === 0) {
        return <EmptyState icon={Video} title={`No watched videos found for ${artist.name}`} />;
    }

    // The artist id is part of the key: switching artists keeps this component mounted,
    // so the next artist would otherwise open with the same boxes expanded.
    const allVideosId = `${artist.id}-all`;

    function setBoxOpen(boxId: string, open: boolean) {
        const next = new Set(expandedBoxes);
        if (open) {
            next.add(boxId);
        } else {
            next.delete(boxId);
        }
        setExpandedBoxes(next);
    }

    // "All videos" and every year show the same table, only with different videos.
    function renderTable(videos: LinkDto[], year?: string) {
        return (
            <ArtistVideosTable
                artistName={artist.name}
                artistMembers={artist.members}
                year={year}
                links={videos}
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
        );
    }

    return (
        <div className="space-y-3">
            <CollapsibleBox
                title="All videos"
                meta={videoCountLabel(watchedVideos.length)}
                label={`All videos (${watchedVideos.length})`}
                open={expandedBoxes.has(allVideosId)}
                onOpenChange={(open) => setBoxOpen(allVideosId, open)}
            >
                {renderTable(watchedVideos)}
            </CollapsibleBox>

            {years.map((year) => {
                const videosInYear = videosByYear.get(year) || [];
                const yearId = `${artist.id}-${year}`;
                return (
                    <CollapsibleBox
                        key={yearId}
                        title={year}
                        meta={videoCountLabel(videosInYear.length)}
                        label={`${year} videos (${videosInYear.length})`}
                        open={expandedBoxes.has(yearId)}
                        onOpenChange={(open) => setBoxOpen(yearId, open)}
                    >
                        {renderTable(videosInYear, year)}
                    </CollapsibleBox>
                );
            })}
        </div>
    );
}
