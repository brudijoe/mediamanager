import type { ArtistWithMembersDto } from "@/api/artists";
import {
    useDeleteVideo,
    useUpdateVideoDetails,
    useSaveVideoHighlight,
    useDeleteVideoHighlight,
} from "@/hooks/useVideos";
import type { VideoDto } from "@/types/types";
import { ArtistVideosTable } from "./artist-videos-table";

type ArtistVideosTableWithActionsProps = {
    artist: ArtistWithMembersDto;
    videos: VideoDto[];
    /** The year these videos are from, e.g. "2026". Leave it out for all videos. */
    year?: string;
};

/**
 * The artist video table with edit, delete and highlight actions already connected to the API.
 * Used on the artist page and the keyword page, so both tables look and work the same.
 */
export function ArtistVideosTableWithActions({ artist, videos, year }: ArtistVideosTableWithActionsProps) {
    const deleteVideoMutation = useDeleteVideo();
    const updateVideoMutation = useUpdateVideoDetails();
    const saveHighlightMutation = useSaveVideoHighlight();
    const deleteHighlightMutation = useDeleteVideoHighlight();

    return (
        <ArtistVideosTable
            artistName={artist.name}
            artistMembers={artist.members}
            year={year}
            videos={videos}
            pendingVideoId={deleteVideoMutation.isPending
                ? deleteVideoMutation.variables
                : undefined}
            errorVideoId={deleteVideoMutation.variables}
            deleteError={deleteVideoMutation.error?.message}
            updatePendingVideoId={updateVideoMutation.isPending
                ? updateVideoMutation.variables?.id
                : undefined}
            updateErrorVideoId={updateVideoMutation.variables?.id}
            updateError={updateVideoMutation.error?.message}
            saveHighlightPendingVideoId={saveHighlightMutation.isPending
                ? saveHighlightMutation.variables?.videoId
                : undefined}
            saveHighlightPendingId={saveHighlightMutation.isPending
                ? saveHighlightMutation.variables?.highlightId
                : undefined}
            saveHighlightErrorVideoId={saveHighlightMutation.variables?.videoId}
            saveHighlightErrorId={saveHighlightMutation.variables?.highlightId}
            saveHighlightError={saveHighlightMutation.error?.message}
            deleteHighlightPendingVideoId={deleteHighlightMutation.isPending
                ? deleteHighlightMutation.variables?.videoId
                : undefined}
            deleteHighlightPendingId={deleteHighlightMutation.isPending
                ? deleteHighlightMutation.variables?.highlightId
                : undefined}
            deleteHighlightErrorVideoId={deleteHighlightMutation.variables?.videoId}
            deleteHighlightErrorId={deleteHighlightMutation.variables?.highlightId}
            deleteHighlightError={deleteHighlightMutation.error?.message}
            onDelete={(id, onSuccess) => deleteVideoMutation.mutate(
                id,
                { onSuccess },
            )}
            onUpdate={(id, details, onSuccess) => updateVideoMutation.mutate(
                { id, details },
                { onSuccess },
            )}
            onSaveHighlight={(videoId, highlightId, highlight, onSuccess) =>
                saveHighlightMutation.mutate(
                    { videoId, highlightId, highlight },
                    { onSuccess },
                )}
            onDeleteHighlight={(videoId, highlightId, onSuccess) =>
                deleteHighlightMutation.mutate(
                    { videoId, highlightId },
                    { onSuccess },
                )}
        />
    );
}
