import type { Transport } from "../lib/api";
import type { ApiResponse } from "../lib/forward";
import type { Artist, HighlightInput, Keyword, Video, VideoDetailsInput } from "../lib/types";

type FakeBackendData = {
    videos?: Video[];
    artists?: Artist[];
    keywords?: string[];
    /** The groups of keywords that are not only for artists, by name. */
    keywordGroups?: Record<string, Keyword["groups"]>;
    /** Answers every picture upload with this error, like a backend that is out of disk space. */
    pictureError?: string;
};

/** The base64 of a highlight's picture that was saved before the test started. */
export const SAVED_PICTURE = "c2F2ZWQ=";

// A copy, like Chrome's message from the background: the overlay never holds the backend's own
// objects, so a later change in the backend cannot change what the overlay already shows.
function json(status: number, body: unknown): ApiResponse {
    return { status, body: structuredClone(body) };
}

function youtubeIdOf(url: string): string | null {
    return new URL(url).searchParams.get("v");
}

/**
 * A tiny Mediamanager in memory, so the tests run the real API client against
 * the same rules as the backend (members must belong to the video, …).
 */
export function createFakeBackend(data: FakeBackendData = {}) {
    const videos = data.videos ?? [];
    const artists = data.artists ?? [];
    const keywords = [...(data.keywords ?? [])];
    /** The base64 picture each highlight got, by highlight id. */
    const pictures = new Map<number, string>();
    let nextId = 1000;

    function findVideo(id: number): Video | undefined {
        return videos.find((video) => video.id === id);
    }

    function membersOf(ids: number[]) {
        return artists.flatMap((artist) =>
            artist.members
                .filter((member) => ids.includes(member.id))
                .map((member) => ({ id: member.id, name: member.name, status: member.status, aliases: member.aliases, artistName: artist.name })),
        );
    }

    const transport: Transport = async ({ method, path, body }) => {
        const route = `${method} ${path}`;

        let match = route.match(/^GET \/videos\/youtube\/(.+)$/);
        if (match) {
            const video = videos.find((saved) => youtubeIdOf(saved.url) === match![1]);
            return video ? json(200, video) : json(404, { error: "Video not found." });
        }

        if (route === "POST /videos") {
            const { url } = body as { url: string };
            const existing = videos.find((saved) => youtubeIdOf(saved.url) === youtubeIdOf(url));
            if (existing) {
                return json(409, { error: "This video has already been added.", videoId: existing.id });
            }
            const video = createVideo({ id: nextId++, url, status: "watching" });
            videos.push(video);
            return json(201, video);
        }

        match = route.match(/^PATCH \/videos\/(\d+)$/);
        if (match) {
            const video = findVideo(Number(match[1]));
            if (!video) return json(404, { error: "Video not found." });
            const details = body as VideoDetailsInput;
            // Same rule as the backend: a watched video belongs to an artist or to Entertainment.
            if (details.status === "watched" && details.artistId === null && video.entertainmentChannelId === null) {
                return json(400, { error: "An artist is required when a video is marked as watched." });
            }
            video.artistId = details.artistId;
            video.artistName = artists.find((artist) => artist.id === details.artistId)?.name ?? null;
            video.members = membersOf(details.memberIds);
            video.status = details.status;
            video.rating = details.rating;
            video.skipped = details.skipped;
            // Like the backend: blank counts as no description.
            video.description = details.description?.trim() || null;
            video.keywords = details.keywords;
            video.isCollaboration = details.isCollaboration;
            video.publishedAt = details.publishedAt;
            // Like the backend: the overlay builds its details panel anew from a newer save.
            video.updatedAt = new Date(Date.parse(video.updatedAt) + 1000).toISOString();
            return json(200, details);
        }

        match = route.match(/^POST \/videos\/(\d+)\/highlights$/);
        if (match) {
            const video = findVideo(Number(match[1]));
            if (!video) return json(404, { error: "Video not found." });
            const highlight = body as HighlightInput;
            if (highlight.memberIds.some((id) => !video.members.some((member) => member.id === id))) {
                return json(400, { error: "Highlight members must be assigned to this video." });
            }
            const unknown = highlight.keywords.filter((keyword) => !keywords.includes(keyword));
            if (unknown.length > 0) {
                return json(400, { error: `Unknown keywords: ${unknown.join(", ")}.` });
            }
            const saved = {
                ...highlight,
                id: nextId++,
                videoId: video.id,
                members: membersOf(highlight.memberIds),
                imageFile: null,
                createdAt: "2026-12-19T10:00:00.000Z",
                updatedAt: "2026-12-19T10:00:00.000Z",
            };
            video.highlights.push(saved);
            return json(201, saved);
        }

        match = route.match(/^PATCH \/videos\/(\d+)\/highlights\/(\d+)$/);
        if (match) {
            const video = findVideo(Number(match[1]));
            const index = video?.highlights.findIndex((highlight) => highlight.id === Number(match![2])) ?? -1;
            if (!video || index === -1) return json(404, { error: "Highlight not found." });
            const highlight = body as HighlightInput;
            if (highlight.memberIds.some((id) => !video.members.some((member) => member.id === id))) {
                return json(400, { error: "Highlight members must be assigned to this video." });
            }
            const saved = { ...video.highlights[index], ...highlight, members: membersOf(highlight.memberIds) };
            video.highlights[index] = saved;
            return json(200, saved);
        }

        match = route.match(/^PUT \/videos\/(\d+)\/frames-blocked$/);
        if (match) {
            const video = findVideo(Number(match[1]));
            if (!video) return json(404, { error: "Video not found." });
            video.framesBlocked = true;
            return { status: 204, body: null };
        }

        match = route.match(/^PUT \/videos\/(\d+)\/highlights\/(\d+)\/image$/);
        if (match) {
            const highlight = findVideo(Number(match[1]))?.highlights.find((saved) => saved.id === Number(match![2]));
            if (!highlight) return json(404, { error: "Highlight not found." });
            if (data.pictureError) return json(500, { error: data.pictureError });
            const { image } = body as { image: string };
            pictures.set(highlight.id, image);
            highlight.imageFile = `highlights/${nextId++}.webp`;
            // Like the backend: a saved frame shows the video's frames are not blocked.
            findVideo(Number(match[1]))!.framesBlocked = false;
            return json(200, { imageFile: highlight.imageFile });
        }

        match = route.match(/^DELETE \/videos\/(\d+)\/highlights\/(\d+)$/);
        if (match) {
            const video = findVideo(Number(match[1]));
            const index = video?.highlights.findIndex((highlight) => highlight.id === Number(match![2])) ?? -1;
            if (!video || index === -1) return json(404, { error: "Highlight not found." });
            video.highlights.splice(index, 1);
            return { status: 204, body: null };
        }

        match = route.match(/^GET \/images\/(.+)$/);
        if (match) {
            const highlight = videos.flatMap((video) => video.highlights).find((saved) => saved.imageFile === match![1]);
            if (!highlight) return json(404, { error: "Image not found." });
            // An uploaded picture comes back as sent; one saved before the test gets a stand-in.
            return json(200, { dataUrl: `data:image/webp;base64,${pictures.get(highlight.id) ?? SAVED_PICTURE}` });
        }

        if (route === "GET /artists") {
            return json(200, { artists });
        }

        if (route === "GET /keywords") {
            const list: Keyword[] = keywords.map((name, index) => ({ id: index + 1, name, groups: data.keywordGroups?.[name] ?? ["artists"], videoCount: 0, highlightCount: 0, usage: [] }));
            return json(200, { keywords: list });
        }

        return json(404, { error: `No fake route for ${route}.` });
    };

    return { transport, videos, artists, pictures };
}

export function createVideo(overrides: Partial<Video> = {}): Video {
    return {
        id: 71,
        url: "https://www.youtube.com/watch?v=hOavoHSG7qc",
        thumbnailUrl: null,
        refreshRemainingMs: 0,
        title: "tripleS Mochiz",
        description: null,
        channelName: "tripleS official",
        channelId: null,
        publishedAt: "2026-12-01",
        englishSubtitles: true,
        subtitleCheckedAt: null,
        subtitleCheckFailed: false,
        subtitlesNeeded: true,
        positionSeconds: null,
        durationSeconds: 1200,
        rating: null,
        skipped: false,
        status: "watching",
        artistId: null,
        artistName: null,
        artists: [],
        artistChannelId: null,
        entertainmentChannelId: null,
        isCollaboration: false,
        keywords: [],
        members: [],
        highlights: [],
        framesBlocked: false,
        isSeen: false,
        watchedAt: null,
        lastWatchedAt: null,
        rewatches: [],
        groupVideoIds: [],
        createdAt: "2026-12-19T10:00:00.000Z",
        updatedAt: "2026-12-19T10:00:00.000Z",
        ...overrides,
    };
}

export function createArtist(id: number, name: string, members: { id: number; name: string; status?: "active" | "former" }[]): Artist {
    return {
        id,
        name,
        type: "group",
        gender: "female",
        status: "active",
        debutDate: null,
        isMusicOnly: false,
        imageFile: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        members: members.map((member) => ({
            id: member.id,
            artistId: id,
            idolId: null,
            name: member.name,
            status: member.status ?? "active",
            aliases: [],
            imageSourceUrl: null,
            imageFile: null,
            imageFocusX: 50,
            imageFocusY: 50,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
            otherGroups: [],
            videoCount: 0,
            highlightCount: 0,
            keywords: [],
        })),
        youtubeChannels: [],
        contractEnd: null,
        videoCount: 0,
        releaseCount: 0,
        videoRating: null,
        musicRating: null,
        keywords: [],
        relatedArtists: [],
    };
}
