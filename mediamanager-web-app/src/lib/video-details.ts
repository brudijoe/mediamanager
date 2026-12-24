import type { VideoDetailsInput, VideoDto } from "@/types/types";

// The API always expects the full details, so changes are applied on top of the current ones.
export function detailsWith(video: VideoDto, changes: Partial<VideoDetailsInput>): VideoDetailsInput {
    return {
        description: video.description,
        publishedAt: video.publishedAt,
        rating: video.rating,
        skipped: video.skipped,
        status: video.status,
        artistId: video.artistId,
        isCollaboration: video.isCollaboration,
        memberIds: video.members.map((member) => member.id),
        keywords: video.keywords,
        ...changes,
    };
}

// The rules below are shared by the app's details dialog and the Chrome
// extension's overlay, so both ask for the same things.

export type DetailErrors = {
    publishedAt?: string;
    artist?: string;
};

// Same order as in the form, so the first missing field is the one furthest up.
export const DETAIL_FIELD_ORDER = ["publishedAt", "artist"] as const;

export function getDetailErrors({ needsPublishedAt, publishedAt, status, artistId, artistOptional }: {
    needsPublishedAt: boolean;
    publishedAt: string;
    status: VideoDetailsInput["status"];
    artistId: number | null;
    /** The video already belongs somewhere else: its channel is in Entertainment (ADR 0035). */
    artistOptional: boolean;
}): DetailErrors {
    const errors: DetailErrors = {};
    // Without a date the video ends up under "Unknown year".
    if (needsPublishedAt && !publishedAt) {
        errors.publishedAt = "Pick the date the video was published.";
    }
    // A watched video appears in the artist collection, which needs its artist. Members,
    // rating and description are optional (ADR 0018, 0024): without a description the
    // YouTube title is shown.
    if (status === "watched" && artistId === null && !artistOptional) {
        errors.artist = "Choose an artist.";
    }
    return errors;
}

// The field's placeholder: what lists and the video page show while the video
// has no description of its own (ADR 0024).
export function getTitleDescription(video: { title: string | null }): string {
    return video.title?.trim() ?? "";
}

/**
 * The description the details form starts with: only the user's own text, so
 * an empty field means "show the YouTube title" and is saved as null.
 */
export function getSavedDescription(video: { description: string | null }): string {
    return video.description?.trim() ?? "";
}
