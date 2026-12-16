import type { VideoDetailsInput, VideoDto } from "@/types/types";

// The API always expects the full details, so changes are applied on top of the current ones.
export function detailsWith(video: VideoDto, changes: Partial<VideoDetailsInput>): VideoDetailsInput {
    return {
        description: video.description,
        publishedAt: video.publishedAt,
        rating: video.rating,
        status: video.status,
        artistId: video.artistId,
        isCollaboration: video.isCollaboration,
        memberIds: video.members.map((member) => member.id),
        keywords: video.keywords,
        ...changes,
    };
}
