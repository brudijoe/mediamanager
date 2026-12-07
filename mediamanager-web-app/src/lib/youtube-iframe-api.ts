// Minimal types for the parts of the YouTube IFrame Player API we use.
// Reference: https://developers.google.com/youtube/iframe_api_reference
export type YouTubePlayer = {
    getCurrentTime: () => number;
    destroy: () => void;
};

export type YouTubePlayerOptions = {
    videoId: string;
    width: string;
    height: string;
    playerVars: Record<string, number>;
    events: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
        onError?: (event: { data: number }) => void;
    };
};

export type YouTubeIframeApi = {
    Player: new (element: HTMLElement, options: YouTubePlayerOptions) => YouTubePlayer;
};

declare global {
    // Adding properties to the global Window only works with an interface, not a type.
    // oxlint-disable-next-line typescript/consistent-type-definitions
    interface Window {
        YT?: YouTubeIframeApi;
        onYouTubeIframeAPIReady?: () => void;
    }
}

export const YOUTUBE_PLAYER_STATE = {
    ENDED: 0,
    PLAYING: 1,
    PAUSED: 2,
} as const;

let apiPromise: Promise<YouTubeIframeApi> | null = null;

// Loads YouTube's player script once and shares it between all players.
export function loadYouTubeIframeApi(): Promise<YouTubeIframeApi> {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (apiPromise) return apiPromise;

    apiPromise = new Promise((resolve, reject) => {
        // YouTube calls this global function when the script is ready.
        window.onYouTubeIframeAPIReady = () => {
            if (window.YT) resolve(window.YT);
        };

        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        script.onerror = () => {
            // Allow a retry the next time the player opens (e.g. after being offline).
            apiPromise = null;
            script.remove();
            reject(new Error("The YouTube player could not be loaded."));
        };
        document.head.appendChild(script);
    });

    return apiPromise;
}
