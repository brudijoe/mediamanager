import { entertainmentVideoPath } from "@/lib/entertainment-paths";
import { videoPath } from "@/lib/slug";
import type { VideoDto } from "@/types/types";

/**
 * Where a video has its page: below its artist, else below its channel of Entertainment.
 * Null when it belongs to neither; while it is open, its card is on the Videos page.
 */
export function videoPagePath(video: Pick<VideoDto, "id" | "artistName" | "publishedAt" | "entertainmentChannelId">): string | null {
    if (video.artistName) {
        return videoPath(video.artistName, video.publishedAt, video.id);
    }
    if (video.entertainmentChannelId !== null) {
        return entertainmentVideoPath(video.entertainmentChannelId, video.id);
    }
    return null;
}
