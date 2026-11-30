import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { LinkDto, LinkRowProps } from "@/types/types";
import { LinkCard } from "./link-card";

const link: LinkDto = {
    id: 1,
    url: "https://youtube.com/watch?v=first",
    thumbnailUrl: "https://i.ytimg.com/vi/first/hqdefault.jpg",
    title: "First video",
    channelName: "Example Channel",
    englishSubtitles: true,
    subtitleCheckedAt: "2026-01-01T00:00:00.000Z",
    subtitleCheckFailed: false,
    artistId: 1,
    artistName: "tripleS",
    artistGenre: "K-Pop",
    isCollaboration: true,
    members: [{
        id: 1,
        name: "SooMin",
        status: "active",
        aliases: ["Soomin"],
        artistName: "tripleS",
    }],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

function renderCard(overrides: Partial<LinkRowProps> = {}) {
    const props: LinkRowProps = {
        link,
        isDeleting: false,
        isRefreshing: false,
        refreshError: null,
        onDelete: vi.fn(),
        onRefresh: vi.fn(),
        ...overrides,
    };

    return { ...render(<LinkCard {...props} />), props };
}

describe("LinkCard", () => {
    it("shows the channel, title, and high-quality thumbnail", () => {
        const { container } = renderCard();
        const card = screen.getByTestId("link-card-1");

        expect(within(card).getByRole("link", { name: "First video" })).toHaveAttribute("href", link.url);
        expect(within(card).getByRole("img", { name: "Thumbnail for First video" })).toHaveAttribute(
            "src",
            "https://i.ytimg.com/vi/first/maxresdefault.jpg",
        );
        expect(within(card).getByText("Example Channel")).toBeInTheDocument();
        expect(within(card).getByRole("img", { name: "English subtitles available" })).toBeInTheDocument();
        expect(container.querySelector("img")).toHaveClass("w-full");
    });

    it("shows a clear status when the Subchecker lookup fails", () => {
        renderCard({
            link: {
                ...link,
                englishSubtitles: null,
                subtitleCheckedAt: null,
                subtitleCheckFailed: true,
            },
        });

        expect(screen.getByRole("img", { name: "Subtitle check unavailable" })).toBeInTheDocument();
    });

    it("shows missing metadata clearly and lets the user refresh it", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({
            link: { ...link, title: null, channelName: null },
        });

        expect(screen.getByText("Channel unavailable")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Video title unavailable" })).toBeInTheDocument();
        expect(screen.getByText(link.url)).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Refresh video info" }));
        expect(props.onRefresh).toHaveBeenCalledOnce();
    });

    it("shows a refresh error and progress state", () => {
        renderCard({
            isRefreshing: true,
            refreshError: "Subchecker lookup is unavailable.",
        });

        expect(screen.getByRole("img", { name: "Checking subtitles" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Refresh video info" })).toBeDisabled();
        expect(screen.getByRole("alert")).toHaveTextContent("Subchecker lookup is unavailable.");
    });

    it("falls back to the available thumbnail when the higher-quality image is missing", () => {
        renderCard();
        const image = screen.getByRole("img", { name: "Thumbnail for First video" });

        fireEvent.error(image);

        expect(image).toHaveAttribute("src", link.thumbnailUrl);
    });

    it("asks for confirmation before deleting", async () => {
        const user = userEvent.setup();
        const { props } = renderCard();

        await user.click(screen.getByRole("button", { name: "Delete link" }));
        const dialog = screen.getByRole("dialog");
        expect(within(dialog).getByText("Delete this link?")).toBeInTheDocument();
        expect(props.onDelete).not.toHaveBeenCalled();

        await user.click(within(dialog).getByRole("button", { name: "Delete link" }));
        expect(props.onDelete).toHaveBeenCalledOnce();
    });

    it("confirms before opening the video on YouTube", async () => {
        const user = userEvent.setup();
        renderCard();

        await user.click(screen.getByRole("link", { name: "First video" }));
        const dialog = screen.getByRole("dialog");
        expect(within(dialog).getByText("Open this link on YouTube?")).toBeInTheDocument();
        expect(within(dialog).getByRole("link", { name: "Continue to YouTube" })).toHaveAttribute(
            "href",
            link.url,
        );
    });

    it("omits the thumbnail when no thumbnail URL is available", () => {
        renderCard({ link: { ...link, thumbnailUrl: null } });

        expect(screen.queryByRole("img", { name: /thumbnail/i })).not.toBeInTheDocument();
    });
});
