import type { Api } from "./api";
import type { Video, VideoDetailsInput } from "./types";

/** What the overlay edits; the publication date comes from YouTube and stays as it is. */
export type EditedDetails = Omit<VideoDetailsInput, "publishedAt" | "positionSeconds">;

type SaveDetailsInput = {
    api: Api;
    youtubeId: string;
    /** Null when the video is not in Mediamanager yet. */
    video: Video | null;
    details: EditedDetails;
    /** Where the user is in the video; a new video starts there. */
    currentSeconds: number;
};

/**
 * Saves the video's details like the app's details dialog. A video that is not
 * in Mediamanager yet is added first, so its date and channel come from YouTube.
 */
export async function saveDetails({ api, youtubeId, video, details, currentSeconds }: SaveDetailsInput): Promise<Video> {
    const saved = video ?? await api.addVideo(youtubeId, currentSeconds);
    await api.updateVideoDetails(saved.id, { ...details, publishedAt: saved.publishedAt });
    // Reload so the overlay shows the saved members, keywords and status.
    return await api.findVideo(youtubeId) ?? saved;
}
