import { Link } from "react-router";
import { Sparkles } from "lucide-react";
import { DeleteIconButton } from "@/components/common/delete-icon-button";
import { playerControlClassName } from "@/components/common/player-control";
import { DetailFacts, DetailRow } from "@/components/common/detail-card";
import { EmptyState } from "@/components/common/empty-state";
import { RatingBadge } from "@/components/common/rating-badge";
import { TimestampButton } from "@/components/common/timestamp-button";
import { StatusSection } from "@/components/layout/status-board";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { FieldError } from "@/components/ui/field";
import { useDeleteVideoHighlight, useSaveVideoHighlight } from "@/hooks/useVideos";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { ThumbnailControls } from "@/pages/video-card";
import { artistSearchPath } from "@/lib/slug";
import type { HighlightInput, VideoDto, VideoHighlightDto } from "@/types/types";
import { formatHighlightTime, highlightTitle } from "./highlight-label";
import { HighlightPicture } from "./highlight-picture";
import { HighlightMembers } from "./highlight-members";
import { VideoHighlightDialog } from "./video-highlight-dialog";

type SaveHighlight = (
    videoId: number,
    highlightId: number | undefined,
    input: HighlightInput,
    onSuccess: () => void,
) => void;

type HighlightCardProps = {
    video: VideoDto;
    highlight: VideoHighlightDto;
    isSaving: boolean;
    saveError?: string;
    isDeleting: boolean;
    deleteError?: string;
    onSave: SaveHighlight;
    onOpenDelete: () => void;
    onDelete: () => Promise<unknown>;
};

/**
 * One highlight, built like the cards in the To-Watch column: its picture (or a placeholder)
 * first, with the time at the bottom left and edit and delete at the right, then the title and
 * rating, members and keywords. The picture starts level with the video's thumbnail beside it.
 */
function HighlightCard({ video, highlight, isSaving, saveError, isDeleting, deleteError, onSave, onOpenDelete, onDelete }: HighlightCardProps) {
    const time = formatHighlightTime(highlight);
    const title = highlightTitle(highlight);

    // Saving a new start keeps everything else of the highlight. The end stays
    // only while it is still after the new start.
    function saveTime(positionSeconds: number, onSuccess: () => void) {
        let endSeconds = highlight.endSeconds;
        if (endSeconds !== null && endSeconds <= positionSeconds) {
            endSeconds = null;
        }
        onSave(
            video.id,
            highlight.id,
            {
                description: highlight.description,
                positionSeconds,
                endSeconds,
                rating: highlight.rating,
                memberIds: highlight.members.map((member) => member.id),
                keywords: highlight.keywords,
            },
            onSuccess,
        );
    }

    function renderTimeButton() {
        return (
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
                        label={`Open ${title} at ${time} on YouTube`}
                        title="Open or save time on YouTube"
                        className={playerControlClassName}
                        onClick={() => openDialog({ withTimestamp: true })}
                    />
                )}
            </DialogOpenYouTubeLink>
        );
    }

    // Edit, then delete as the last item, like on every card.
    function renderActions() {
        return (
            <>
                <VideoHighlightDialog
                    video={video}
                    highlight={highlight}
                    isPending={isSaving}
                    error={saveError}
                    onSave={onSave}
                    onThumbnail
                />
                <DeleteIconButton
                    thing="highlight"
                    label={`Delete highlight ${title}`}
                    description={title}
                    isPending={isDeleting}
                    error={deleteError}
                    onOpen={onOpenDelete}
                    onConfirm={onDelete}
                    onThumbnail
                />
            </>
        );
    }

    return (
        <li>
            {/* size="sm": 12px padding, like the video's card, so both pictures start at the same height. */}
            <Card size="sm">
                <CardContent>
                    {/* Wraps by the room it has, like DetailMediaCard: the text sits beside the
                        picture while it gets at least 176px, else below it. */}
                    <div className="flex flex-wrap items-start gap-3">
                        {/* Like the video's thumbnail: as wide as a phone, else 320px with the text beside it, so
                            the 640×360 frame is never stretched across a wide page. In the 320px column from lg:
                            it fills the column and the text moves below it. */}
                        <div className="relative w-full shrink-0 overflow-hidden rounded-md sm:w-80 lg:w-full">
                            <HighlightPicture highlight={highlight} framesBlocked={video.framesBlocked} title={title} withControls className="w-full rounded-none" />
                            <ThumbnailControls timeline={null}>
                                {renderTimeButton()}
                                <div className="ml-auto flex items-center gap-2">{renderActions()}</div>
                            </ThumbnailControls>
                        </div>
                        <div className="min-w-44 flex-1 space-y-3">
                            <h3 className="font-semibold leading-snug [overflow-wrap:anywhere]">
                                {title}
                            </h3>
                            {/* Only what was saved: empty rows would make the narrow column long. */}
                            {(highlight.rating !== null || highlight.members.length > 0 || highlight.keywords.length > 0) && (
                                <DetailFacts>
                                    {/* First, like on the video's own card. */}
                                    {highlight.rating !== null && (
                                        <DetailRow label="Rating">
                                            <RatingBadge rating={highlight.rating} />
                                        </DetailRow>
                                    )}
                                    {highlight.members.length > 0 && (
                                        <DetailRow label="Members">
                                            <HighlightMembers members={highlight.members} videoArtistName={video.artistName} />
                                        </DetailRow>
                                    )}
                                    {highlight.keywords.length > 0 && (
                                        <DetailRow label="Keywords">
                                            <span className="flex flex-wrap gap-1">
                                                {highlight.keywords.map((keyword) => (
                                                    // Opens the artist's highlights searched for it, like a video's keyword opens its videos.
                                                    // A video on its page always has an artist; the check only satisfies the type.
                                                    <Badge
                                                        key={keyword}
                                                        variant="secondary"
                                                        render={video.artistName ? <Link to={artistSearchPath(video.artistName, "highlights", keyword)} /> : undefined}
                                                    >
                                                        {keyword}
                                                    </Badge>
                                                ))}
                                            </span>
                                        </DetailRow>
                                    )}
                                </DetailFacts>
                            )}
                            <FieldError>{saveError}</FieldError>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </li>
    );
}

/**
 * "Highlights" column of the video page, like the To-Watch column: compact cards, an empty
 * state, and "Add highlight" at the end. Add, edit, delete, and jump to a highlight on YouTube.
 */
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

    let list = <EmptyState icon={Sparkles} color="highlights" title="No highlights yet" />;
    if (highlights.length > 0) {
        list = (
            <ul aria-label="Highlights" className="grid gap-3">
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
                        <HighlightCard
                            key={highlight.id}
                            video={video}
                            highlight={highlight}
                            isSaving={saveMutation.isPending && savedHighlightId === highlight.id}
                            saveError={saveError}
                            isDeleting={deleteMutation.isPending && deletedHighlightId === highlight.id}
                            deleteError={deleteError}
                            onSave={saveHighlight}
                            onOpenDelete={() => deleteMutation.reset()}
                            onDelete={() => deleteMutation.mutateAsync({ videoId: video.id, highlightId: highlight.id })}
                        />
                    );
                })}
            </ul>
        );
    }

    // No limit shown: nobody saves 100 highlights, and the backend says so if it ever happens.
    return (
        <StatusSection
            title="Highlights"
            // Yellow like the Highlights card of the artist page, so highlights look the same everywhere.
            icon={<Sparkles aria-hidden="true" className="size-4 text-section-highlights" />}
            count={highlights.length}
        >
            {list}
            <VideoHighlightDialog
                video={video}
                isPending={saveMutation.isPending && savedHighlightId === undefined}
                error={newHighlightError}
                onSave={saveHighlight}
            />
        </StatusSection>
    );
}
