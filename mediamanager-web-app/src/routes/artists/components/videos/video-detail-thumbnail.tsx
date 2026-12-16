import type { ReactNode } from "react";
import { CopyLinkButton } from "@/components/common/copy-link-button";
import { playerControlClassName } from "@/components/common/player-control";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { PlayableThumbnail, ThumbnailControls } from "@/pages/video-card";
import type { VideoDto } from "@/types/types";
import { VideoThumbnail } from "./video-thumbnail";

/**
 * The thumbnail on the video page, a slim version of the Watching card: play on the picture,
 * status at the bottom left and copy link at the bottom right. So the page needs no extra "YouTube" row.
 */
export function VideoDetailThumbnail({ video, statusSelect }: {
    video: Pick<VideoDto, "url" | "title" | "thumbnailUrl">;
    /** The status select, which gets the player look here, like on the Watching card. */
    statusSelect: ReactNode;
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
                        <div className="ml-auto">
                            <CopyLinkButton url={video.url} title={video.title} className={playerControlClassName} />
                        </div>
                    </ThumbnailControls>
                </div>
            )}
        </DialogOpenYouTubeLink>
    );
}
