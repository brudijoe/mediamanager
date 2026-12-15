import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { VideoThumbnail } from "./video-thumbnail";

const url = "https://i.ytimg.com/vi/1/hqdefault.jpg";

describe("VideoThumbnail", () => {
    it("loads the normal thumbnail lazily for small images", () => {
        render(<VideoThumbnail url={url} title="Girls Never Die MV" />);

        const thumbnail = screen.getByRole("img", { name: "Thumbnail for Girls Never Die MV" });
        expect(thumbnail).toHaveAttribute("src", url);
        expect(thumbnail).toHaveAttribute("loading", "lazy");
    });

    it("tries the high resolution thumbnail first and falls back to the normal one", () => {
        render(<VideoThumbnail url={url} title="Girls Never Die MV" highQuality />);

        const thumbnail = screen.getByRole("img", { name: "Thumbnail for Girls Never Die MV" });
        expect(thumbnail).toHaveAttribute("src", "https://i.ytimg.com/vi/1/maxresdefault.jpg");

        fireEvent.error(thumbnail);
        expect(screen.getByRole("img", { name: "Thumbnail for Girls Never Die MV" })).toHaveAttribute("src", url);
    });

    it("shows a placeholder when there is no thumbnail or none could be loaded", () => {
        const { rerender } = render(<VideoThumbnail url={null} title="Video" />);
        expect(screen.queryByRole("img")).not.toBeInTheDocument();

        rerender(<VideoThumbnail url={url} title="Video" />);
        fireEvent.error(screen.getByRole("img", { name: "Thumbnail for Video" }));
        expect(screen.queryByRole("img")).not.toBeInTheDocument();
    });
});
