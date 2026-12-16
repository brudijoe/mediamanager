import { useState } from "react";
import { QueueCard } from "@/components/common/queue-card";
import { FieldError } from "@/components/ui/field";
import { useDeleteVideo, useUpdateVideoDetails } from "@/hooks/useVideos";
import { DialogVideoDetails } from "@/pages/dialog-video-details";
import { detailsWith } from "@/lib/video-details";
import { DeleteVideoButton, VideoStatusSelect } from "@/pages/video-card";
import type { VideoDto } from "@/types/types";

type VideoStatus = VideoDto["status"];

/**
 * Card for the To-Watch column, built like the To-Listen albums. It only offers
 * what is needed before watching: status and delete.
 */
export function ToWatchVideoCard({ video }: { video: VideoDto }) {
    const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
    const updateMutation = useUpdateVideoDetails();
    const deleteMutation = useDeleteVideo();
    const title = video.title?.trim() || "Video title unavailable";

    function changeStatus(status: VideoStatus) {
        // Watched videos need artist, rating, and description, so ask for them first.
        if (status === "watched") {
            setDetailsDialogOpen(true);
            return;
        }
        updateMutation.mutate({ id: video.id, details: detailsWith(video, { status }) });
    }

    return (
        <QueueCard
            testId={`video-card-${video.id}`}
            subtitle={video.channelName || "Channel unavailable"}
            title={title}
            media={video.thumbnailUrl && (
                // Decorative: the title above already names the video.
                <img
                    src={video.thumbnailUrl}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="aspect-video w-full rounded-md object-cover"
                />
            )}
            status={
                <VideoStatusSelect
                    videoId={video.id}
                    status={video.status}
                    disabled={updateMutation.isPending}
                    onChange={changeStatus}
                />
            }
            deleteButton={
                <DeleteVideoButton
                    isDeleting={deleteMutation.isPending}
                    onDelete={() => deleteMutation.mutate(video.id)}
                />
            }
        >
            <FieldError>
                {updateMutation.error?.message ?? deleteMutation.error?.message}
            </FieldError>
            {detailsDialogOpen && (
                <DialogVideoDetails
                    video={video}
                    open
                    onOpenChange={setDetailsDialogOpen}
                    isPending={updateMutation.isPending}
                    error={updateMutation.error?.message}
                    initialStatus="watched"
                    onSave={(details, onSuccess) => updateMutation.mutate(
                        { id: video.id, details },
                        { onSuccess },
                    )}
                />
            )}
        </QueueCard>
    );
}
