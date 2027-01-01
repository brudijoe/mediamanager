import type { VideoDto, VideoHighlightDto } from "@/types/types";

// Shared test data: one video of tripleS, as the backend returns it.
export const testVideo: VideoDto = {
    id: 1,
    url: "https://youtube.com/watch?v=first",
    thumbnailUrl: "https://i.ytimg.com/vi/first/hqdefault.jpg",
    refreshRemainingMs: 0,
    title: "First video",
    description: "A funny clip",
    channelName: "Example Channel",
    channelId: "UCExampleChannelId",
    publishedAt: "2026-11-30",
    englishSubtitles: false,
    subtitleCheckedAt: "2026-01-01T00:00:00.000Z",
    subtitleCheckFailed: false,
    subtitlesNeeded: true,
    positionSeconds: null,
    durationSeconds: 1593,
    rating: 8,
    skipped: false,
    status: "to-watch",
    artistId: 1,
    artistName: "tripleS",
    artists: [{ id: 1, name: "tripleS" }],
    artistChannelId: null,
    entertainmentChannelId: null,
    isCollaboration: true,
    keywords: ["funny"],
    members: [{
        id: 1,
        name: "SooMin",
        status: "active",
        aliases: ["Soomin"],
        artistName: "tripleS",
    }],
    highlights: [],
    framesBlocked: false,
    isSeen: false,
    watchedAt: null,
    lastWatchedAt: null,
    rewatches: [],
    groupVideoIds: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

/** The values the backend derives from the status and the rewatches (ADR 0044). */
export function withSeenValues(video: VideoDto): VideoDto {
    if (video.status !== "watched" && video.status !== "archived") {
        return { ...video, isSeen: false, lastWatchedAt: null };
    }
    return { ...video, isSeen: true, lastWatchedAt: video.rewatches.at(-1)?.watchedAt ?? video.watchedAt };
}

/** A highlight of `testVideo` without members, keywords and picture, unless overridden. */
export function makeHighlight(overrides: Partial<VideoHighlightDto> = {}): VideoHighlightDto {
    return {
        id: 1,
        videoId: 1,
        description: null,
        positionSeconds: 65,
        endSeconds: null,
        rating: null,
        keywords: [],
        members: [],
        imageFile: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        ...overrides,
    };
}
