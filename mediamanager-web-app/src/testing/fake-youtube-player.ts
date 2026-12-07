import type { YouTubePlayerOptions } from "@/lib/youtube-iframe-api";

// Stands in for YouTube's player so tests never load the real script.
export class FakeYouTubePlayer {
    static instances: FakeYouTubePlayer[] = [];

    options: YouTubePlayerOptions;
    currentTime = 0;
    destroyed = false;

    constructor(_element: HTMLElement, options: YouTubePlayerOptions) {
        this.options = options;
        FakeYouTubePlayer.instances.push(this);
        // The real player also reports "ready" asynchronously.
        queueMicrotask(() => options.events.onReady?.());
    }

    getCurrentTime() {
        return this.currentTime;
    }

    destroy() {
        this.destroyed = true;
    }

    changeState(state: number) {
        this.options.events.onStateChange?.({ data: state });
    }

    fail(errorCode: number) {
        this.options.events.onError?.({ data: errorCode });
    }
}

export function installFakeYouTubePlayer() {
    FakeYouTubePlayer.instances = [];
    window.YT = { Player: FakeYouTubePlayer };
}

export function uninstallFakeYouTubePlayer() {
    delete window.YT;
}

export function latestFakePlayer() {
    const player = FakeYouTubePlayer.instances.at(-1);
    if (!player) throw new Error("No YouTube player was created.");
    return player;
}
