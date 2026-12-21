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
    /** The player cannot take frames of this video (DRM), so the video is marked (ADR 0028). */
    framesBlocked?: boolean;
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
 * Sends a highlight's picture. A picture that fails does not undo the saved
 * highlight (ADR 0027): the app shows the video's thumbnail instead, and
 * "Use current frame" can send it again later.
 */
export async function sendPicture(api: Api, videoId: number, highlightId: number, frame: string): Promise<void> {
    try {
        await api.setHighlightImage(videoId, highlightId, frame);
    } catch {
        // Nothing to undo: the highlight is saved, only without its picture.
    }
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
        let highlightId: number;
        try {
            const highlight = await api.addHighlight(video.id, toHighlightInput(scene));
            highlightId = highlight.id;
        } catch (error) {
            const message = error instanceof Error ? error.message : "Could not save the scene.";
            failed.push({ ...scene, error: message });
            continue;
        }
        if (scene.image) {
            await sendPicture(api, video.id, highlightId, scene.image);
        }
    }

    if (input.framesBlocked && !video.framesBlocked) {
        try {
            await api.markFramesBlocked(video.id);
        } catch {
            // Only the placeholder's text depends on it; the highlights are saved.
        }
    }

    // Reload so the panel shows the new highlights and members.
    const reloaded = await api.findVideo(youtubeId);
    return { video: reloaded ?? video, scenes: [...failed, ...notReady] };
}
