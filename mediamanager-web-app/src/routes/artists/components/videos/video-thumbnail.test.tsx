import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect } from "vitest";
import { test } from "@/testing/msw/test";
import { VideoThumbnail } from "./video-thumbnail";

const url = "https://i.ytimg.com/vi/1/hqdefault.jpg";

// These tests load real images one after the other, which can take longer than the
// default second on a busy CI machine.
const imageTimeout = { timeout: 5000 };

/** A real image of this size, so the browser reports "load" like it does for YouTube's. */
async function createImage(width: number, height: number) {
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext("2d")!.fillRect(0, 0, width, height);
    return (await canvas.convertToBlob()).arrayBuffer();
}

function imageResponse(status: number, body: ArrayBuffer) {
    return new HttpResponse(body, { status, headers: { "Content-Type": "image/png" } });
}

describe("VideoThumbnail", () => {
    test("loads the normal thumbnail lazily for small images", () => {
        render(<VideoThumbnail url={url} title="Girls Never Die MV" />);

        const thumbnail = screen.getByRole("img", { name: "Thumbnail for Girls Never Die MV" });
        expect(thumbnail).toHaveAttribute("src", url);
        expect(thumbnail).toHaveAttribute("loading", "lazy");
    });

    test("tries the high resolution thumbnail first and falls back to the normal one", () => {
        render(<VideoThumbnail url={url} title="Girls Never Die MV" highQuality />);

        const thumbnail = screen.getByRole("img", { name: "Thumbnail for Girls Never Die MV" });
        expect(thumbnail).toHaveAttribute("src", "https://i.ytimg.com/vi/1/maxresdefault.jpg");

        fireEvent.error(thumbnail);
        expect(screen.getByRole("img", { name: "Thumbnail for Girls Never Die MV" })).toHaveAttribute("src", url);
    });

    test("falls back when YouTube sends its small placeholder image with the 404", async ({ worker }) => {
        // Created before rendering, so drawing them does not count as loading time.
        const placeholderImage = await createImage(120, 90);
        const normalImage = await createImage(480, 360);
        worker.use(
            http.get("https://i.ytimg.com/vi/no-large/maxresdefault.jpg", () => imageResponse(404, placeholderImage)),
            http.get("https://i.ytimg.com/vi/no-large/hqdefault.jpg", () => imageResponse(200, normalImage)),
        );
        const normalUrl = "https://i.ytimg.com/vi/no-large/hqdefault.jpg";
        render(<VideoThumbnail url={normalUrl} title="Video" highQuality />);

        const thumbnail = screen.getByRole<HTMLImageElement>("img", { name: "Thumbnail for Video" });
        await waitFor(() => expect(thumbnail.naturalWidth).toBe(480), imageTimeout);
        expect(thumbnail).toHaveAttribute("src", normalUrl);
    });

    test("shows the gray box when YouTube has only its placeholder image", async ({ worker }) => {
        const placeholderImage = await createImage(120, 90);
        worker.use(http.get("https://i.ytimg.com/vi/deleted/*", () => imageResponse(404, placeholderImage)));
        render(<VideoThumbnail url="https://i.ytimg.com/vi/deleted/hqdefault.jpg" title="Video" highQuality />);

        await waitFor(() => expect(screen.queryByRole("img")).not.toBeInTheDocument(), imageTimeout);
    });

    test("shows a placeholder when there is no thumbnail or none could be loaded", () => {
        const { rerender } = render(<VideoThumbnail url={null} title="Video" />);
        expect(screen.queryByRole("img")).not.toBeInTheDocument();

        rerender(<VideoThumbnail url={url} title="Video" />);
        fireEvent.error(screen.getByRole("img", { name: "Thumbnail for Video" }));
        expect(screen.queryByRole("img")).not.toBeInTheDocument();
    });
});
