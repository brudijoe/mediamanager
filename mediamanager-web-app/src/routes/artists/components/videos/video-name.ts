import type { VideoDto } from "@/types/types";

/** Our description first; the YouTube title only when there is none. */
export function videoName(video: VideoDto): string {
    return video.description?.trim() || video.title?.trim() || "Untitled video";
}
