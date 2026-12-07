import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { LinkDto } from "@/types/types";
import { VideoSummary } from "./video-summary";

function link(overrides: Partial<LinkDto> = {}): LinkDto {
    return {
        id: 1,
        url: "https://youtube.com/watch?v=1",
        thumbnailUrl: "https://i.ytimg.com/vi/1/hqdefault.jpg",
        refreshRemainingMs: 0,
        title: "Girls Never Die MV",
        description: "Music video",
        channelName: null,
        channelId: null,
        publishedAt: null,
        englishSubtitles: null,
        subtitleCheckedAt: null,
        subtitleCheckFailed: false,
        playableInEmbed: null,
        positionSeconds: null,
        durationSeconds: null,
        rating: 9,
        status: "watched",
        artistId: 1,
        artistName: "tripleS",
        artistGenre: "K-Pop",
        isCollaboration: false,
        keywords: [],
        members: [],
        highlights: [],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        ...overrides,
    };
}

describe("VideoSummary", () => {
    it("shows a lazy mini thumbnail, the description, and the YouTube title", () => {
        render(<VideoSummary link={link()} />);

        const thumbnail = screen.getByRole("img", { name: "Thumbnail for Girls Never Die MV" });
        expect(thumbnail).toHaveAttribute("src", "https://i.ytimg.com/vi/1/hqdefault.jpg");
        expect(thumbnail).toHaveAttribute("loading", "lazy");
        expect(screen.getByText("Music video")).toBeInTheDocument();
        expect(screen.getByText("Girls Never Die MV")).toBeInTheDocument();
    });

    it("shows a placeholder and a dash when thumbnail, description, and title are missing", () => {
        render(<VideoSummary link={link({ thumbnailUrl: null, description: null, title: null })} />);

        expect(screen.queryByRole("img")).not.toBeInTheDocument();
        expect(screen.getByText("—")).toBeInTheDocument();
    });
});
