import type { VideoDto } from "@/types/types";

/** The videos on an artist's videos page. The keyword counts on the details page use them, too, so a click finds as many. */
export function watchedVideosOf(videos: VideoDto[], artistId: number): VideoDto[] {
    return videos.filter((video) => video.artistId === artistId && video.status === "watched");
}
