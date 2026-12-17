import type { ReactNode } from "react";
import { CopyLinkButton } from "@/components/common/copy-link-button";
import { playerControlClassName } from "@/components/common/player-control";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { PlayableThumbnail, ThumbnailControls } from "@/pages/video-card";
import type { VideoDto } from "@/types/types";
import { VideoThumbnail } from "./video-thumbnail";

/**
 * The thumbnail on the video page, a slim version of the Watching card: play on the picture,
 * status at the bottom left, copy link, edit and delete at the bottom right. So the page needs
 * no extra "YouTube" row, and everything the user can change sits in one bar.
 */
export function VideoDetailThumbnail({ video, statusSelect, actions }: {
    video: Pick<VideoDto, "url" | "title" | "thumbnailUrl">;
    /** The status select, which gets the player look here, like on the Watching card. */
    statusSelect: ReactNode;
    /** Edit and delete, right of copy link. */
    actions: ReactNode;
}) {
    const title = video.title || "video";

    return (
        <DialogOpenYouTubeLink url={video.url}>
            {(openDialog) => (
                // 320px wide = 180px high: a bit higher than the six fact rows, so the play button stays clear of the controls bar.
                <div className="relative w-full overflow-hidden rounded-md sm:w-80">
                    <PlayableThumbnail title={title} onPlay={() => openDialog()}>
                        <VideoThumbnail url={video.thumbnailUrl} title={title} highQuality className="w-full" />
                    </PlayableThumbnail>
                    <ThumbnailControls timeline={null}>
                        {statusSelect}
                        <div className="ml-auto flex items-center gap-2">
                            <CopyLinkButton url={video.url} title={video.title} className={playerControlClassName} />
                            {actions}
                        </div>
                    </ThumbnailControls>
                </div>
            )}
        </DialogOpenYouTubeLink>
    );
}
