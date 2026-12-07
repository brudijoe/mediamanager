import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { YOUTUBE_PLAYER_STATE } from "@/lib/youtube-iframe-api";
import {
    FakeYouTubePlayer,
    installFakeYouTubePlayer,
    latestFakePlayer,
    uninstallFakeYouTubePlayer,
} from "@/testing/fake-youtube-player";
import { DialogVideoPlayer } from "./dialog-video-player";

function renderPlayer(overrides: Partial<Parameters<typeof DialogVideoPlayer>[0]> = {}) {
    const props = {
        url: "https://www.youtube.com/watch?v=wfaL-baiNUo",
        videoId: "wfaL-baiNUo",
        title: "First video",
        positionSeconds: 120,
        saveError: null,
        onOpenChange: vi.fn(),
        onSavePosition: vi.fn(),
        onEnded: vi.fn(),
        ...overrides,
    };
    const result = render(<DialogVideoPlayer {...props} />);
    return { ...result, props };
}

// Waits until the fake player exists and has reported "ready".
async function readyPlayer() {
    await waitFor(() => expect(FakeYouTubePlayer.instances).toHaveLength(1));
    await Promise.resolve();
    return latestFakePlayer();
}

describe("DialogVideoPlayer", () => {
    beforeEach(installFakeYouTubePlayer);
    afterEach(() => {
        vi.useRealTimers();
        uninstallFakeYouTubePlayer();
    });

    it("starts the video at the saved position", async () => {
        renderPlayer();

        expect(screen.getByRole("dialog")).toHaveTextContent("First video");
        const player = await readyPlayer();
        expect(player.options.videoId).toBe("wfaL-baiNUo");
        expect(player.options.playerVars).toMatchObject({ autoplay: 1, start: 120 });
    });

    it("saves the position when the video is paused, but not twice for the same spot", async () => {
        const { props } = renderPlayer();
        const player = await readyPlayer();

        player.changeState(YOUTUBE_PLAYER_STATE.PLAYING);
        player.currentTime = 305.7;
        player.changeState(YOUTUBE_PLAYER_STATE.PAUSED);
        player.changeState(YOUTUBE_PLAYER_STATE.PAUSED);

        expect(props.onSavePosition).toHaveBeenCalledTimes(1);
        expect(props.onSavePosition).toHaveBeenCalledWith(305);
    });

    it("does not save when the position did not change", async () => {
        const { props } = renderPlayer();
        const player = await readyPlayer();

        player.changeState(YOUTUBE_PLAYER_STATE.PLAYING);
        player.currentTime = 120;
        player.changeState(YOUTUBE_PLAYER_STATE.PAUSED);

        expect(props.onSavePosition).not.toHaveBeenCalled();
    });

    it("keeps the saved position when the dialog closes before the video played", async () => {
        const { props, unmount } = renderPlayer({ positionSeconds: 917 });
        const player = await readyPlayer();

        // YouTube reports 0 seconds when the video failed or has not started yet.
        player.currentTime = 0;
        player.fail(150);
        unmount();

        expect(props.onSavePosition).not.toHaveBeenCalled();
    });

    it("saves the position regularly while the video plays", async () => {
        const { props } = renderPlayer();
        const player = await readyPlayer();
        vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });

        player.changeState(YOUTUBE_PLAYER_STATE.PLAYING);
        player.currentTime = 130;
        vi.advanceTimersByTime(15_000);
        expect(props.onSavePosition).toHaveBeenLastCalledWith(130);

        player.currentTime = 145;
        vi.advanceTimersByTime(15_000);
        expect(props.onSavePosition).toHaveBeenLastCalledWith(145);
        expect(props.onSavePosition).toHaveBeenCalledTimes(2);
    });

    it("saves the position and removes the player when the dialog closes", async () => {
        const { props, unmount } = renderPlayer();
        const player = await readyPlayer();

        player.changeState(YOUTUBE_PLAYER_STATE.PLAYING);
        player.currentTime = 200;
        unmount();

        expect(props.onSavePosition).toHaveBeenCalledWith(200);
        expect(player.destroyed).toBe(true);
    });

    it("reports when the video has ended", async () => {
        const { props } = renderPlayer();
        const player = await readyPlayer();

        player.changeState(YOUTUBE_PLAYER_STATE.PLAYING);
        player.currentTime = 1593;
        player.changeState(YOUTUBE_PLAYER_STATE.ENDED);

        expect(props.onSavePosition).toHaveBeenCalledWith(1593);
        expect(props.onEnded).toHaveBeenCalled();
    });

    it("explains when the video cannot be embedded", async () => {
        renderPlayer();
        const player = await readyPlayer();

        player.fail(150);

        expect(await screen.findByRole("alert")).toHaveTextContent("Open it on YouTube instead");
    });

    it("shows an error when saving the position failed", () => {
        renderPlayer({ saveError: "The position could not be saved." });

        expect(screen.getByRole("alert")).toHaveTextContent("The position could not be saved.");
    });

    it("opens YouTube at the current position instead of the last saved one", async () => {
        const { props } = renderPlayer();
        const player = await readyPlayer();
        const youtubeLink = screen.getByRole("link", { name: "Open on YouTube" });
        expect(youtubeLink).toHaveAttribute("href", "https://www.youtube.com/watch?v=wfaL-baiNUo&t=120");

        player.currentTime = 250;
        // Stop the browser from really opening a new tab during the test.
        youtubeLink.addEventListener("click", (event) => event.preventDefault());
        fireEvent.click(youtubeLink);

        expect(youtubeLink).toHaveAttribute("href", "https://www.youtube.com/watch?v=wfaL-baiNUo&t=250");
        expect(props.onOpenChange).toHaveBeenCalledWith(false);
    });
});
