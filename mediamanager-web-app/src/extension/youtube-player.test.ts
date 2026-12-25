import { afterEach, describe, expect, it } from "vitest";
import { removeRanges, youtubePlayer } from "./youtube-player";

function createPlayer(): HTMLVideoElement {
    document.body.innerHTML = '<div class="ytp-progress-bar"></div><video class="html5-main-video"></video>';
    const video = document.querySelector("video")!;
    // A video of 20 minutes without loading one.
    Object.defineProperty(video, "duration", { value: 1200 });
    return video;
}

afterEach(() => {
    document.body.innerHTML = "";
});

describe("youtubePlayer", () => {
    it("draws scenes and saved highlights on the timeline", () => {
        createPlayer();

        youtubePlayer.showRanges([
            { start: 300, end: 600, saved: false },
            { start: 900, end: null, saved: true },
        ]);

        const markers = document.querySelectorAll<HTMLElement>("#mediamanager-scene-markers > div");
        expect([...markers].map((marker) => [marker.style.left, marker.style.width])).toEqual([["25%", "25%"], ["75%", "2px"]]);

        removeRanges();
        expect(document.getElementById("mediamanager-scene-markers")).toBeNull();
    });

    /** A video whose time the test sets, with play and pause noted in `calls`. */
    function createControlledPlayer() {
        const video = createPlayer();
        Object.defineProperty(video, "currentTime", { value: 0, writable: true, configurable: true });
        const calls: string[] = [];
        video.play = async () => {
            calls.push("play");
        };
        video.pause = () => {
            calls.push("pause");
        };
        function moveTo(seconds: number) {
            video.currentTime = seconds;
            video.dispatchEvent(new Event("timeupdate"));
        }
        return { video, calls, moveTo };
    }

    it("gives the video's length, and none before it is known", () => {
        // createPlayer gives a video of 20 minutes.
        createPlayer();
        expect(youtubePlayer.duration()).toBe(1200);

        document.body.innerHTML = '<video class="html5-main-video"></video>';
        // No metadata loaded yet.
        expect(youtubePlayer.duration()).toBeNull();
    });

    it("plays a highlight from its start and pauses at its end", () => {
        const { calls, moveTo } = createControlledPlayer();

        youtubePlayer.playRange(7, 11);

        expect(youtubePlayer.currentTime()).toBe(7);
        moveTo(10.8);
        expect(calls).toEqual(["play"]);
        moveTo(11.1);
        expect(calls).toEqual(["play", "pause"]);
    });

    it("plays on without a jump and still pauses at the end", () => {
        const { video, calls, moveTo } = createControlledPlayer();
        moveTo(8.4);
        let jumps = 0;
        Object.defineProperty(video, "currentTime", { get: () => 8.4, set: () => { jumps++; }, configurable: true });

        youtubePlayer.resumeRange(11);

        expect(jumps).toBe(0);
        Object.defineProperty(video, "currentTime", { value: 11.1, writable: true });
        video.dispatchEvent(new Event("timeupdate"));
        expect(calls).toEqual(["play", "pause"]);
    });

    it("stops watching for the end when the user jumped past it", () => {
        const { calls, moveTo } = createControlledPlayer();

        youtubePlayer.playRange(7, 11);
        moveTo(60);
        moveTo(11);

        expect(calls).toEqual(["play"]);
    });

    it("stops watching for the end when the video pauses or another range plays", () => {
        const { video, calls, moveTo } = createControlledPlayer();

        youtubePlayer.playRange(7, 11);
        video.dispatchEvent(new Event("pause"));
        moveTo(11);
        expect(calls).toEqual(["play"]);

        youtubePlayer.playRange(20, 25);
        youtubePlayer.playRange(30, null);
        moveTo(25);
        expect(calls).toEqual(["play", "play", "play"]);
    });

    it("plays and pauses the video", () => {
        const video = createPlayer();
        const calls: string[] = [];
        video.play = async () => {
            calls.push("play");
        };
        video.pause = () => {
            calls.push("pause");
        };

        youtubePlayer.play();
        youtubePlayer.pause();

        expect(calls).toEqual(["play", "pause"]);
    });

    it("tells when the video starts or stops playing, also through YouTube's own button", () => {
        const video = createPlayer();
        let paused = true;
        Object.defineProperty(video, "paused", { get: () => paused });
        let changes = 0;
        const unsubscribe = youtubePlayer.subscribe(() => changes++);

        paused = false;
        video.dispatchEvent(new Event("play"));
        expect(youtubePlayer.isPaused()).toBe(false);
        paused = true;
        video.dispatchEvent(new Event("pause"));
        expect(youtubePlayer.isPaused()).toBe(true);
        expect(changes).toBe(2);

        unsubscribe();
        video.dispatchEvent(new Event("play"));
        expect(changes).toBe(2);
    });

    it("tells when the video moves on or jumps", () => {
        const video = createPlayer();
        let changes = 0;
        const unsubscribe = youtubePlayer.subscribe(() => changes++);

        video.dispatchEvent(new Event("timeupdate"));
        video.dispatchEvent(new Event("seeked"));

        expect(changes).toBe(2);
        unsubscribe();
    });
});

describe("captureFrame", () => {
    /** A real playing video: a canvas painted red, streamed into YouTube's video element. */
    async function createPlayingVideo(): Promise<HTMLVideoElement> {
        document.body.innerHTML = '<div id="movie_player"><video class="html5-main-video" muted></video></div>';
        const source = document.createElement("canvas");
        source.width = 320;
        source.height = 180;
        const context = source.getContext("2d")!;
        context.fillStyle = "rgb(255, 0, 0)";
        context.fillRect(0, 0, 320, 180);
        const video = document.querySelector("video")!;
        video.srcObject = source.captureStream();
        await video.play();
        await expect.poll(() => video.videoWidth).toBeGreaterThan(0);
        return video;
    }

    /** The middle pixel of the picture, to see that the frame was really drawn. */
    async function middlePixel(dataUrl: string): Promise<number[]> {
        const image = new Image();
        image.src = dataUrl;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d")!;
        context.drawImage(image, 0, 0);
        return [...context.getImageData(image.width / 2, image.height / 2, 1, 1).data.slice(0, 3)];
    }

    it("takes the frame shown now as a 640×360 WebP", async () => {
        await createPlayingVideo();

        const frame = youtubePlayer.captureFrame();

        expect(frame).toMatch(/^data:image\/webp;base64,/);
        const image = new Image();
        image.src = frame!;
        await image.decode();
        expect([image.width, image.height]).toEqual([640, 360]);
        const [red, green, blue] = await middlePixel(frame!);
        expect(red).toBeGreaterThan(200);
        expect(green + blue).toBeLessThan(60);
    });

    it("takes no frame while an ad plays", async () => {
        await createPlayingVideo();
        document.getElementById("movie_player")!.classList.add("ad-showing");

        expect(youtubePlayer.captureFrame()).toBeNull();
    });

    it("takes no frame without a loaded video", () => {
        createPlayer();
        expect(youtubePlayer.captureFrame()).toBeNull();

        document.body.innerHTML = "";
        expect(youtubePlayer.captureFrame()).toBeNull();
    });
});

describe("framesBlocked", () => {
    it("is false for a video whose frames can be read", () => {
        createPlayer();
        expect(youtubePlayer.framesBlocked()).toBe(false);

        document.body.innerHTML = "";
        expect(youtubePlayer.framesBlocked()).toBe(false);
    });

    it("is true for a protected video (DRM)", () => {
        createPlayer();
        // A real DRM session needs a license server; the browser sets this once it has one.
        Object.defineProperty(document.querySelector("video")!, "mediaKeys", { value: {} });

        expect(youtubePlayer.framesBlocked()).toBe(true);
    });
});
