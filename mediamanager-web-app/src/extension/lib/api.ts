import type { ApiRequest, ApiResponse } from "./forward";
import type { Artist, HighlightInput, Keyword, Video, VideoDetailsInput, VideoHighlight } from "./types";

export class ApiError extends Error {
    readonly status: number;

    constructor(status: number, message: string) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

export type Transport = (request: ApiRequest) => Promise<ApiResponse>;

/** The content script cannot reach Mediamanager itself, so the background sends every request. */
export const messageTransport: Transport = async (request) => {
    const response: ApiResponse | undefined = await chrome.runtime.sendMessage(request);
    if (!response) {
        return { status: 0, body: { error: "The extension was updated. Reload the page." } };
    }
    return response;
};

function errorMessage(response: ApiResponse): string {
    const body = response.body as { error?: unknown } | null;
    if (typeof body?.error === "string") {
        return body.error;
    }
    return `Mediamanager answered with status ${response.status}.`;
}

export type Api = ReturnType<typeof createApi>;

export function createApi(transport: Transport) {
    async function send<T>(method: ApiRequest["method"], path: string, body?: unknown): Promise<T> {
        const response = await transport({ type: "api", method, path, body });
        if (response.status < 200 || response.status >= 300) {
            throw new ApiError(response.status, errorMessage(response));
        }
        return response.body as T;
    }

    async function findVideo(youtubeId: string): Promise<Video | null> {
        try {
            return await send<Video>("GET", `/videos/youtube/${encodeURIComponent(youtubeId)}`);
        } catch (error) {
            if (error instanceof ApiError && error.status === 404) {
                return null;
            }
            throw error;
        }
    }

    return {
        findVideo,

        /** A link with a timestamp saves the video as "Watching" (see POST /videos). */
        async addVideo(youtubeId: string, seconds: number): Promise<Video> {
            const url = `https://www.youtube.com/watch?v=${encodeURIComponent(youtubeId)}&t=${Math.floor(seconds)}`;
            try {
                return await send<Video>("POST", "/videos", { url });
            } catch (error) {
                // Saved in the web app in the meantime: use that video.
                if (error instanceof ApiError && error.status === 409) {
                    const video = await findVideo(youtubeId);
                    if (video) {
                        return video;
                    }
                }
                throw error;
            }
        },

        async getArtists(): Promise<Artist[]> {
            const list = await send<{ artists: Artist[] }>("GET", "/artists");
            return list.artists;
        },

        async getKeywords(): Promise<Keyword[]> {
            const list = await send<{ keywords: Keyword[] }>("GET", "/keywords");
            return list.keywords;
        },

        updateVideoDetails(videoId: number, details: VideoDetailsInput): Promise<unknown> {
            return send("PATCH", `/videos/${videoId}`, details);
        },

        addHighlight(videoId: number, highlight: HighlightInput): Promise<VideoHighlight> {
            return send<VideoHighlight>("POST", `/videos/${videoId}/highlights`, highlight);
        },

        /** Remembers that no frames of the video can be taken (DRM, ADR 0028). */
        markFramesBlocked(videoId: number): Promise<unknown> {
            return send("PUT", `/videos/${videoId}/frames-blocked`);
        },

        /** A saved picture (`imageFile` of a highlight) as a `data:` URL, to show it on YouTube. */
        async getImage(imageFile: string): Promise<string> {
            const response = await transport({ type: "api", method: "GET", path: `/images/${imageFile}`, image: true });
            if (response.status < 200 || response.status >= 300) {
                throw new ApiError(response.status, errorMessage(response));
            }
            return (response.body as { dataUrl: string }).dataUrl;
        },

        /** Saves a frame (a `data:` URL from the player) as the highlight's picture (ADR 0027). */
        setHighlightImage(videoId: number, highlightId: number, frame: string): Promise<unknown> {
            // The API takes the bare base64, without "data:image/webp;base64,".
            const image = frame.slice(frame.indexOf(",") + 1);
            return send("PUT", `/videos/${videoId}/highlights/${highlightId}/image`, { image });
        },

        updateHighlight(videoId: number, highlightId: number, highlight: HighlightInput): Promise<unknown> {
            return send("PATCH", `/videos/${videoId}/highlights/${highlightId}`, highlight);
        },

        async deleteHighlight(videoId: number, highlightId: number): Promise<void> {
            try {
                await send("DELETE", `/videos/${videoId}/highlights/${highlightId}`);
            } catch (error) {
                // Already deleted in the app before the overlay reloaded: what the user wanted is done.
                if (error instanceof ApiError && error.status === 404) {
                    return;
                }
                throw error;
            }
        },
    };
}
