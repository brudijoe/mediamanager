import type { ArtistWithMembersDto } from "@/api/artists";
import {
    useDeleteLink,
    useUpdateLinkDetails,
    useSaveVideoHighlight,
    useDeleteVideoHighlight,
} from "@/hooks/useLinks";
import type { LinkDto } from "@/types/types";
import { ArtistVideosTable } from "./artist-videos-table";

type ArtistVideosTableWithActionsProps = {
    artist: ArtistWithMembersDto;
    links: LinkDto[];
    /** The year these videos are from, e.g. "2026". Leave it out for all videos. */
    year?: string;
};

/**
 * The artist video table with edit, delete and highlight actions already connected to the API.
 * Used on the artist page and the keyword page, so both tables look and work the same.
 */
export function ArtistVideosTableWithActions({ artist, links, year }: ArtistVideosTableWithActionsProps) {
    const deleteLinkMutation = useDeleteLink();
    const updateLinkMutation = useUpdateLinkDetails();
    const saveHighlightMutation = useSaveVideoHighlight();
    const deleteHighlightMutation = useDeleteVideoHighlight();

    return (
        <ArtistVideosTable
            artistName={artist.name}
            artistMembers={artist.members}
            year={year}
            links={links}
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
