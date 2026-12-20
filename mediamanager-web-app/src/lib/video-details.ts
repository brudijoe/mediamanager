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
    description?: string;
};

// Same order as in the form, so the first missing field is the one furthest up.
export const DETAIL_FIELD_ORDER = ["publishedAt", "artist", "description"] as const;

export function getDetailErrors({ needsPublishedAt, publishedAt, status, artistId, description }: {
    needsPublishedAt: boolean;
    publishedAt: string;
    status: VideoDetailsInput["status"];
    artistId: number | null;
    description: string;
}): DetailErrors {
    const errors: DetailErrors = {};
    // Without a date the video ends up under "Unknown year".
    if (needsPublishedAt && !publishedAt) {
        errors.publishedAt = "Pick the date the video was published.";
    }
    // A watched video appears in the artist collection, which needs these. Members and
    // rating are optional (ADR 0018): the description starts as the title, so nothing has to be typed.
    if (status !== "watched") {
        return errors;
    }
    if (artistId === null) {
        errors.artist = "Choose an artist.";
    }
    if (!description.trim()) {
        errors.description = "Enter a description.";
    }
    return errors;
}

// Same "Channel - Title" text the user sees on the card, so many imported
// videos can be completed without typing a description by hand. Also the
// description field's placeholder, so it still shows after the user cleared it.
export function getTitleDescription(video: { title: string | null; channelName: string | null }): string {
    const title = video.title?.trim();
    if (!title) {
        return "";
    }
    const channelName = video.channelName?.trim();
    if (!channelName) {
        return title;
    }
    return `${channelName} - ${title}`;
}

/**
 * The description the details form starts with: the saved one, else
 * "Channel - Title". The user can still type their own.
 */
export function getInitialDescription(video: { description: string | null; title: string | null; channelName: string | null }): string {
    if (video.description?.trim()) {
        return video.description;
    }
    return getTitleDescription(video);
}
