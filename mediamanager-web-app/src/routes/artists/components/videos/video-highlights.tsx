import { TimestampButton } from "@/components/common/timestamp-button";
import { FieldError } from "@/components/ui/field";
import { useDeleteVideoHighlight, useSaveVideoHighlight } from "@/hooks/useVideos";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import type { HighlightInput, VideoDto, VideoHighlightDto } from "@/types/types";
import { DeleteVideoHighlightButton } from "./delete-video-highlight-button";
import { HighlightDetails } from "./highlight-details";
import { VideoHighlightDialog } from "./video-highlight-dialog";

// The backend stores at most 100 highlights per video.
const MAX_HIGHLIGHTS = 100;

type SaveHighlight = (
    videoId: number,
    highlightId: number | undefined,
    input: HighlightInput,
    onSuccess: () => void,
) => void;

type HighlightRowProps = {
    video: VideoDto;
    highlight: VideoHighlightDto;
    isSaving: boolean;
    saveError?: string;
    isDeleting: boolean;
    deleteError?: string;
    onSave: SaveHighlight;
    onDelete: (onSuccess: () => void) => void;
};

function HighlightRow({ video, highlight, isSaving, saveError, isDeleting, deleteError, onSave, onDelete }: HighlightRowProps) {
    const time = formatYouTubeTimestamp(highlight.positionSeconds);

    // Saving a new time keeps everything else of the highlight.
    function saveTime(positionSeconds: number, onSuccess: () => void) {
        onSave(
            video.id,
            highlight.id,
            {
                description: highlight.description,
                positionSeconds,
                memberIds: highlight.members.map((member) => member.id),
                keywords: highlight.keywords,
            },
            onSuccess,
        );
    }

    return (
        <li className="rounded-lg border p-3">
            {/* On phones the buttons go below the details, so the details get the full width. */}
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <HighlightDetails highlight={highlight} videoArtistName={video.artistName} />
                <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
                    <DialogOpenYouTubeLink
                        url={video.url}
                        timestampInput={{
                            positionSeconds: highlight.positionSeconds,
                            durationSeconds: video.durationSeconds,
                            isSaving,
                            error: saveError ?? null,
                            onSave: saveTime,
                        }}
                    >
                        {(openDialog) => (
                            <TimestampButton
                                time={time}
                                label={`Open ${highlight.description} at ${time} on YouTube`}
                                title="Open or save time on YouTube"
                                onClick={() => openDialog({ withTimestamp: true })}
                            />
                        )}
                    </DialogOpenYouTubeLink>
                    <VideoHighlightDialog
                        video={video}
                        highlight={highlight}
                        isPending={isSaving}
                        error={saveError}
                        onSave={onSave}
                    />
                    <DeleteVideoHighlightButton
                        highlight={highlight}
                        isPending={isDeleting}
                        error={deleteError}
                        onDelete={onDelete}
                    />
                </div>
            </div>
            {saveError && <FieldError className="mt-2">{saveError}</FieldError>}
            {deleteError && <FieldError className="mt-2">{deleteError}</FieldError>}
        </li>
    );
}

/** "Highlights" section of the video page: add, edit, delete, and jump to a highlight on YouTube. */
export function VideoHighlights({ video }: { video: VideoDto }) {
    const saveMutation = useSaveVideoHighlight();
    const deleteMutation = useDeleteVideoHighlight();
    const highlights = [...(video.highlights ?? [])].sort((first, second) => first.positionSeconds - second.positionSeconds);

    // Which highlight the last save or delete was for; undefined = a new highlight.
    const savedHighlightId = saveMutation.variables?.highlightId;
    const deletedHighlightId = deleteMutation.variables?.highlightId;

    const saveHighlight: SaveHighlight = (videoId, highlightId, highlight, onSuccess) => {
        saveMutation.mutate({ videoId, highlightId, highlight }, { onSuccess });
    };

    let newHighlightError;
    if (saveMutation.variables && savedHighlightId === undefined) {
        newHighlightError = saveMutation.error?.message;
    }

    return (
        <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">
                    Highlights ({highlights.length}/{MAX_HIGHLIGHTS})
                </h2>
                <VideoHighlightDialog
                    video={video}
                    disabled={highlights.length >= MAX_HIGHLIGHTS}
                    isPending={saveMutation.isPending && savedHighlightId === undefined}
                    error={newHighlightError}
                    onSave={saveHighlight}
                />
            </div>
            {highlights.length === 0 && (
                <p className="text-sm text-muted-foreground">No highlights saved for this video.</p>
            )}
            {highlights.length > 0 && (
                <ul aria-label="Highlights" className="grid gap-2">
                    {highlights.map((highlight) => {
                        let saveError;
                        if (savedHighlightId === highlight.id) {
                            saveError = saveMutation.error?.message;
                        }
                        let deleteError;
                        if (deletedHighlightId === highlight.id) {
                            deleteError = deleteMutation.error?.message;
                        }
                        return (
                            <HighlightRow
                                key={highlight.id}
                                video={video}
                                highlight={highlight}
                                isSaving={saveMutation.isPending && savedHighlightId === highlight.id}
                                saveError={saveError}
                                isDeleting={deleteMutation.isPending && deletedHighlightId === highlight.id}
                                deleteError={deleteError}
                                onSave={saveHighlight}
                                onDelete={(onSuccess) => deleteMutation.mutate(
                                    { videoId: video.id, highlightId: highlight.id },
                                    { onSuccess },
                                )}
                            />
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
