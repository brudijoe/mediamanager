import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AlbumCover } from "./album-cover";

describe("AlbumCover", () => {
    it("loads the cover without a referrer, otherwise Google blocks it", () => {
        render(<AlbumCover coverUrl="https://yt3.googleusercontent.com/cover=w544-h544" title="<ASSEMBLE25>" />);

        expect(screen.getByRole("img", { name: "Cover of <ASSEMBLE25>" })).toHaveAttribute("referrerpolicy", "no-referrer");
    });

    it("shows a placeholder without a cover", () => {
        render(<AlbumCover coverUrl={null} title="<ASSEMBLE25>" />);

        expect(screen.getByRole("img", { name: "No cover for <ASSEMBLE25>" })).toBeInTheDocument();
    });

    it("shows a placeholder when the cover cannot be loaded", () => {
        render(<AlbumCover coverUrl="https://example.com/missing.jpg" title="<ASSEMBLE25>" />);

        fireEvent.error(screen.getByRole("img", { name: "Cover of <ASSEMBLE25>" }));

        expect(screen.getByRole("img", { name: "No cover for <ASSEMBLE25>" })).toBeInTheDocument();
    });
});
