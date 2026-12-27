import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect } from "vitest";
import { test } from "@/testing/msw/test";
import { VideoThumbnail } from "./video-thumbnail";

const url = "https://i.ytimg.com/vi/1/hqdefault.jpg";

/** A real image of this size, so the browser reports "load" like it does for YouTube's. */
async function createImage(width: number, height: number) {
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext("2d")!.fillRect(0, 0, width, height);
    return (await canvas.convertToBlob()).arrayBuffer();
}

async function imageResponse(status: number, width: number, height: number) {
    const body = await createImage(width, height);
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
        worker.use(
            http.get("https://i.ytimg.com/vi/no-large/maxresdefault.jpg", () => imageResponse(404, 120, 90)),
            http.get("https://i.ytimg.com/vi/no-large/hqdefault.jpg", () => imageResponse(200, 480, 360)),
        );
        const normalUrl = "https://i.ytimg.com/vi/no-large/hqdefault.jpg";
        render(<VideoThumbnail url={normalUrl} title="Video" highQuality />);

        const thumbnail = screen.getByRole<HTMLImageElement>("img", { name: "Thumbnail for Video" });
        await waitFor(() => expect(thumbnail.naturalWidth).toBe(480));
        expect(thumbnail).toHaveAttribute("src", normalUrl);
    });

    test("shows the gray box when YouTube has only its placeholder image", async ({ worker }) => {
        worker.use(http.get("https://i.ytimg.com/vi/deleted/*", () => imageResponse(404, 120, 90)));
        render(<VideoThumbnail url="https://i.ytimg.com/vi/deleted/hqdefault.jpg" title="Video" highQuality />);

        await waitFor(() => expect(screen.queryByRole("img")).not.toBeInTheDocument());
    });

    test("shows a placeholder when there is no thumbnail or none could be loaded", () => {
        const { rerender } = render(<VideoThumbnail url={null} title="Video" />);
        expect(screen.queryByRole("img")).not.toBeInTheDocument();

        rerender(<VideoThumbnail url={url} title="Video" />);
        fireEvent.error(screen.getByRole("img", { name: "Thumbnail for Video" }));
        expect(screen.queryByRole("img")).not.toBeInTheDocument();
    });
});
