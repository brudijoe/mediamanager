import type { VideoDto } from "@/types/types";

/** The videos with these ids, in the order of the ids; the backend decides it. Ids that are not in the list are left out. */
export function pickVideos(videos: VideoDto[], ids: number[]): VideoDto[] {
    return ids
        .map((id) => videos.find((video) => video.id === id))
        .filter((video) => video !== undefined);
}

/** The group of the video without the video itself. */
export function otherGroupVideoIds(video: VideoDto): number[] {
    return video.groupVideoIds.filter((id) => id !== video.id);
}
