import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LinkDto } from "@/types/types";
import { LinkList } from "./link-list";

vi.mock("@/hooks/useKeywords", async () => {
    const { testKeywords } = await import("@/testing/keyword-fixtures");
    return { useKeywords: () => ({ data: testKeywords, isPending: false, isError: false }) };
});

const mocks = vi.hoisted(() => ({
    useDeleteLink: vi.fn(),
    useLinks: vi.fn(),
    useRefreshLinkMetadata: vi.fn(),
    useUpdateLinkDetails: vi.fn(),
    deleteLink: vi.fn(),
    refreshLink: vi.fn(),
    updateDetails: vi.fn(),
}));

vi.mock("@/hooks/useLinks", () => ({
    useDeleteLink: mocks.useDeleteLink,
    useLinks: mocks.useLinks,
    useRefreshLinkMetadata: mocks.useRefreshLinkMetadata,
    useUpdateLinkDetails: mocks.useUpdateLinkDetails,
}));

vi.mock("@/hooks/useArtists", () => ({
    useArtists: () => ({
        data: [{ id: 1, name: "tripleS", genre: "K-Pop", members: [] }],
        isPending: false,
        isError: false,
    }),
}));

const link: LinkDto = {
    id: 1,
    url: "https://youtube.com/watch?v=first",
    thumbnailUrl: "https://i.ytimg.com/vi/first/hqdefault.jpg",
    refreshRemainingMs: 0,
    title: "First video",
    description: null,
    channelName: null,
    channelId: null,
    publishedAt: null,
    englishSubtitles: null,
    subtitleCheckedAt: null,
    subtitleCheckFailed: false,
    playableInEmbed: null,
    positionSeconds: null,
    durationSeconds: null,
    rating: null,
    status: "to-watch",
    artistId: 1,
    artistName: "tripleS",
    artistGenre: "K-Pop",
    isCollaboration: false,
    keywords: [],
    members: [{
        id: 1,
        name: "SooMin",
        status: "active",
        aliases: ["Kim Soo-min"],
        artistName: "tripleS",
    }],
    highlights: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

function configureHooks(linksState: object, deleteState = {}, refreshState = {}) {
    mocks.useLinks.mockReturnValue({ dataUpdatedAt: Date.now(), ...linksState });
    mocks.useDeleteLink.mockReturnValue({ mutate: mocks.deleteLink, ...deleteState });
    mocks.useRefreshLinkMetadata.mockReturnValue({ mutate: mocks.refreshLink, ...refreshState });
    mocks.useUpdateLinkDetails.mockReturnValue({ mutate: mocks.updateDetails });
}

beforeEach(() => {
    configureHooks({ data: [], isPending: false, isError: false });
    mocks.deleteLink.mockReset();
    mocks.refreshLink.mockReset();
    mocks.updateDetails.mockReset();
});

describe("LinkList", () => {
    it("shows the videos of a tab without a search field", () => {
        configureHooks({ data: [link], isPending: false, isError: false });
        render(<LinkList filterStatus="to-watch" />);

        expect(screen.getByTestId("link-card-1")).toBeInTheDocument();
        expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    });

    it("shows loading cards while links are pending", () => {
        configureHooks({ data: undefined, isPending: true, isError: false });

        render(<LinkList filterStatus="to-watch" />);

        const loading = screen.getByRole("status", { name: "Loading links" });
        expect(loading.querySelectorAll('[data-slot="card"]')).toHaveLength(2);
    });

    it("shows error and empty states", () => {
        configureHooks({ data: undefined, isPending: false, isError: true });
        const { rerender } = render(<LinkList filterStatus="to-watch" />);

        expect(screen.getByText("The links could not be loaded.")).toBeInTheDocument();

        configureHooks({ data: [], isPending: false, isError: false });
        rerender(<LinkList filterStatus="to-watch" />);

        expect(screen.getByText("No videos yet")).toBeInTheDocument();
    });

    it("renders links and deletes only after confirmation", async () => {
        const user = userEvent.setup();
        configureHooks({ data: [link], isPending: false, isError: false });
        render(<LinkList filterStatus="to-watch" />);

        const card = screen.getByTestId("link-card-1");
        expect(within(card).getByText("First video")).toBeInTheDocument();
        expect(within(card).queryByRole("link", { name: "First video" })).not.toBeInTheDocument();

        await user.click(within(card).getByRole("button", { name: "Delete link" }));
        expect(mocks.deleteLink).not.toHaveBeenCalled();

        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete link" }));
        expect(mocks.deleteLink).toHaveBeenCalledWith(link.id);
    });

    it("keeps the refresh countdown when cached links are shown again", () => {
        configureHooks({
            data: [{ ...link, refreshRemainingMs: 300_000 }],
            dataUpdatedAt: Date.now() - 60_000,
            isPending: false,
            isError: false,
        });
        render(<LinkList filterStatus="to-watch" />);

        expect(screen.getByRole("button", { name: /available in 04:00/ })).toBeDisabled();
    });

    it("rechecks metadata for an individual saved link", async () => {
        const user = userEvent.setup();
        configureHooks({ data: [link], isPending: false, isError: false });
        render(<LinkList filterStatus="to-watch" />);

        await user.click(screen.getByRole("button", { name: "Subtitle status not checked yet. Refresh subtitles" }));

        expect(mocks.refreshLink).toHaveBeenCalledWith(link.id);
    });

    it("moves a video to watched after collecting its description, rating, and artist", async () => {
        const user = userEvent.setup();
        configureHooks({ data: [link], isPending: false, isError: false });
        render(<LinkList filterStatus="to-watch" />);

        await user.click(screen.getByLabelText("Change status"));
        await user.click(await screen.findByRole("option", { name: "Watched" }));
        fireEvent.change(screen.getByLabelText("Published on"), { target: { value: "2025-12-01" } });
        await user.type(screen.getByLabelText("Description"), "Funny moment");
        await user.click(screen.getByRole("radio", { name: "8/10 Sehr gut" }));
        await user.click(screen.getByRole("button", { name: "Save as watched" }));

        expect(mocks.updateDetails).toHaveBeenCalledWith({
            id: link.id,
            details: {
                description: "Funny moment",
                publishedAt: "2025-12-01",
                rating: 8,
                status: "watched",
                artistId: 1,
                isCollaboration: false,
                memberIds: [1],
                keywords: [],
            },
        }, { onSuccess: expect.any(Function) });
    });

    it("keeps watched videos out of the To-Watch list", () => {
        configureHooks({
            data: [{ ...link, status: "watched" }],
            isPending: false,
            isError: false,
        });
        render(<LinkList filterStatus="to-watch" />);

        expect(screen.queryByTestId("link-card-1")).not.toBeInTheDocument();
        expect(screen.getByText("No videos yet")).toBeInTheDocument();
    });
});
