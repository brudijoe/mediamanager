import type { Api } from "./api";
import { sceneProblem, toHighlightInput, type Scene } from "./scenes";
import type { Video } from "./types";

type SendScenesInput = {
    api: Api;
    youtubeId: string;
    /** Null when the video is not in Mediamanager yet. */
    video: Video | null;
    /** The video's artist, or the one chosen in the overlay when it has none yet. */
    artistId: number | null;
    /** "Members in the video" chosen in the overlay; null when the user did not choose. */
    videoMemberIds: number[] | null;
    scenes: Scene[];
    /** Where the user is in the video; a new video is saved as "Watching" at this point. */
    currentSeconds: number;
};

type SendScenesResult = {
    video: Video;
    /** Scenes that were not sent: without an end, or rejected (with `error`). */
    scenes: Scene[];
};

function unique(ids: number[]): number[] {
    return [...new Set(ids)];
}

/**
 * The API only accepts highlight members that belong to the video, so members
 * picked for a scene (and the "Members in the video") are added to the video
 * first. Members are never removed here; that stays in the app.
 */
export async function addMissingMembers(api: Api, video: Video, artistId: number | null, memberIds: number[]): Promise<void> {
    const videoMemberIds = video.members.map((member) => member.id);
    const missing = memberIds.filter((id) => !videoMemberIds.includes(id));
    const artistChanges = video.artistId === null && artistId !== null;
    if (missing.length === 0 && !artistChanges) {
        return;
    }
    if (artistId === null) {
        throw new Error("Choose the artist of the video first.");
    }

    await api.updateVideoDetails(video.id, {
        description: video.description,
        publishedAt: video.publishedAt,
        rating: video.rating,
        skipped: video.skipped,
        status: video.status,
        artistId,
        isCollaboration: video.isCollaboration,
        memberIds: unique([...videoMemberIds, ...missing]),
        keywords: video.keywords,
    });
}

/**
 * Saves the video if needed, then every finished scene as a highlight. A scene
 * the API rejects stays in the list with its error, so nothing is lost.
 */
export async function sendScenes(input: SendScenesInput): Promise<SendScenesResult> {
    const { api, youtubeId } = input;
    const ready = input.scenes.filter((scene) => sceneProblem(scene) === null);
    const notReady = input.scenes.filter((scene) => sceneProblem(scene) !== null);

    let video = input.video;
    if (!video) {
        video = await api.addVideo(youtubeId, input.currentSeconds);
    }

    const artistId = video.artistId ?? input.artistId;
    const memberIds = unique([...(input.videoMemberIds ?? []), ...ready.flatMap((scene) => scene.memberIds)]);
    await addMissingMembers(api, video, artistId, memberIds);

    const failed: Scene[] = [];
    for (const scene of ready) {
        try {
            await api.addHighlight(video.id, toHighlightInput(scene));
        } catch (error) {
            const message = error instanceof Error ? error.message : "Could not save the scene.";
            failed.push({ ...scene, error: message });
        }
    }

    // Reload so the panel shows the new highlights and members.
    const reloaded = await api.findVideo(youtubeId);
    return { video: reloaded ?? video, scenes: [...failed, ...notReady] };
}
