import { useState } from "react";
import { CardActions } from "@/components/common/card-actions";
import { playerControlClassName } from "@/components/common/player-control";
import { SubtitlePill } from "@/components/common/subtitle-pill";
import { Card } from "@/components/ui/card";
import { FieldError } from "@/components/ui/field";
import { useDeleteVideo, useRefreshVideoMetadata, useUpdateVideoDetails } from "@/hooks/useVideos";
import { DialogVideoDetails } from "@/pages/dialog-video-details";
import { detailsWith } from "@/lib/video-details";
import { videoCardElementId } from "@/lib/card-element-id";
import { DeleteVideoButton, ThumbnailControls, VideoStatusSelect } from "@/pages/video-card";
import type { VideoDto } from "@/types/types";

type VideoStatus = VideoDto["status"];

type ToWatchVideoCardProps = {
    video: VideoDto;
    /** When the video list was loaded (ms), so the refresh countdown starts from there. */
    fetchedAt: number;
};

/**
 * Card for the To-Watch column: a slimmed-down Watching card. It only offers what is
 * needed before watching: status, subtitles and delete, on the thumbnail like on the
 * Watching card. The subtitles decide whether a video can be watched yet.
 */
export function ToWatchVideoCard({ video, fetchedAt }: ToWatchVideoCardProps) {
    const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
    const updateMutation = useUpdateVideoDetails();
    const deleteMutation = useDeleteVideo();
    const refreshMutation = useRefreshVideoMetadata();
    const title = video.title?.trim() || "Video title unavailable";
    const refreshAvailableAt = fetchedAt + video.refreshRemainingMs;

    function changeStatus(status: VideoStatus) {
        // Watched videos need artist, rating, and description, so ask for them first.
        if (status === "watched") {
            setDetailsDialogOpen(true);
            return;
        }
        updateMutation.mutate({ id: video.id, details: detailsWith(video, { status }) });
    }

    function renderStatusSelect(className?: string) {
        return (
            <VideoStatusSelect
                videoId={video.id}
                status={video.status}
                disabled={updateMutation.isPending}
                onChange={changeStatus}
                className={className}
            />
        );
    }

    // Subtitles left of delete, so delete stays the last item, like on every card.
    function renderActions(onThumbnail: boolean) {
        return (
            <div className="flex items-center gap-2">
                <SubtitlePill
                    key={`${video.id}-${refreshAvailableAt}`}
                    englishSubtitles={video.englishSubtitles}
                    subtitleCheckFailed={video.subtitleCheckFailed}
                    subtitlesNeeded={video.subtitlesNeeded}
                    isRefreshing={refreshMutation.isPending}
                    refreshAvailableAt={refreshAvailableAt}
                    onRefresh={() => refreshMutation.mutate(video.id)}
                    className={onThumbnail ? playerControlClassName : undefined}
                />
                <DeleteVideoButton
                    isDeleting={deleteMutation.isPending}
                    onDelete={() => deleteMutation.mutate(video.id)}
                    onThumbnail={onThumbnail}
                />
            </div>
        );
    }

    return (
        <Card id={videoCardElementId(video.id)} tabIndex={-1} data-testid={`video-card-${video.id}`} className="gap-0 overflow-hidden py-0">
            {/* Like the Watching card: thumbnail first with the controls on it, names below. */}
            {video.thumbnailUrl && (
                <div data-testid="video-card-thumbnail" className="relative mx-3 mt-3 overflow-hidden rounded-xl">
                    {/* Decorative: the title below already names the video. */}
                    <img
                        src={video.thumbnailUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="aspect-video w-full object-cover"
                    />
                    <ThumbnailControls timeline={null}>
                        {renderStatusSelect(playerControlClassName)}
                        <div className="ml-auto">{renderActions(true)}</div>
                    </ThumbnailControls>
                </div>
            )}
            <div className="space-y-3 p-3">
                <div>
                    <p className="break-words text-sm text-muted-foreground">
                        {video.channelName || "Channel unavailable"}
                    </p>
                    {/* Never cut off: the column has room, and the whole title tells videos apart. */}
                    <h3 className="font-semibold leading-snug [overflow-wrap:anywhere]">{title}</h3>
                </div>
                {/* Without a thumbnail there is no bar to put the controls on. */}
                {!video.thumbnailUrl && (
                    <CardActions actions={renderActions(false)}>{renderStatusSelect()}</CardActions>
                )}
                <FieldError>
                    {updateMutation.error?.message
                        ?? deleteMutation.error?.message
                        ?? refreshMutation.error?.message}
                </FieldError>
            </div>
            {detailsDialogOpen && (
                <DialogVideoDetails
                    video={video}
                    open
                    onOpenChange={setDetailsDialogOpen}
                    isPending={updateMutation.isPending}
                    error={updateMutation.error?.message}
                    saveStatus="watched"
                    onSave={(details, onSuccess) => updateMutation.mutate(
                        { id: video.id, details },
                        { onSuccess },
                    )}
                />
            )}
        </Card>
    );
}
