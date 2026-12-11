import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { page } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LinkDto } from "@/types/types";
import { pageContainerClassName } from "@/components/layout/page-container";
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

    it("shows an empty state when there are no videos", () => {
        configureHooks({ data: [], isPending: false, isError: false });
        render(<LinkList filterStatus="to-watch" />);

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
        await user.click(screen.getByRole("radio", { name: "8 Sehr gut" }));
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

describe("LinkList layout on different screens", () => {
    // A gray 16:9 picture, so the thumbnail gets its real height without loading from YouTube.
    const thumbnailUrl = `data:image/svg+xml,${encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="gray"/></svg>',
    )}`;
    // The widest controls row: a running countdown and a video longer than an hour.
    const watchingLink: LinkDto = {
        ...link,
        thumbnailUrl,
        status: "watching",
        englishSubtitles: false,
        positionSeconds: 3754,
        durationSeconds: 5193,
        refreshRemainingMs: 120_000,
    };

    afterEach(async () => {
        // Back to the default size of the test browser, so later tests are not affected.
        await page.viewport(414, 896);
    });

    /** Renders the list like on the page (with its padding) at the given screen width. */
    async function renderOnScreen(width: number) {
        // Sizes and hiding need the real layout, so load the app styles.
        await import("@/index.css");
        await page.viewport(width, 900);
        configureHooks({ data: [watchingLink, { ...watchingLink, id: 2 }], isPending: false, isError: false });
        render(
            <div className={pageContainerClassName}>
                <LinkList filterStatus="watching" />
            </div>,
        );
        for (const image of screen.getAllByRole("img", { name: "Thumbnail for First video" }) as HTMLImageElement[]) {
            await waitFor(() => expect(image.naturalWidth).toBeGreaterThan(0));
        }
        return screen.getAllByTestId("link-card-actions")[0];
    }

    function topOf(element: HTMLElement) {
        return element.getBoundingClientRect().top;
    }

    it("combines copy link and subtitles into one button on a 320px phone, in one row", async () => {
        const actions = await renderOnScreen(320);
        const status = within(actions).getByRole("combobox", { name: "Change status" });
        const subtitleMenu = within(actions).getByRole("button", { name: "No English subtitles found" });

        expect(subtitleMenu).toBeVisible();
        expect(within(actions).getByRole("button", { name: "Copy link to First video", hidden: true })).not.toBeVisible();
        expect(topOf(subtitleMenu)).toBe(topOf(status));
        // The duration is left out on phones to make room.
        expect(within(actions).getByTitle("Saved watch position")).toHaveTextContent("1:02:34");
        expect(within(actions).getByText(/1:26:33/)).not.toBeVisible();
    });

    it("keeps the play icon above the timeline on a 320px phone", async () => {
        await renderOnScreen(320);

        const card = screen.getByTestId("link-card-1");
        const playIcon = within(card).getByTestId("play-icon-area").firstElementChild as HTMLElement;
        const track = within(card).getByRole("progressbar", { name: "Watch progress" })
            .querySelector("[data-slot=progress-track]") as HTMLElement;
        expect(playIcon.getBoundingClientRect().bottom).toBeLessThan(track.getBoundingClientRect().top);
    });

    it.each([
        { width: 640, columns: 1 },
        { width: 1024, columns: 2 },
    ])("shows separate buttons and the full time in one row at $width px ($columns column(s))", async ({ width, columns }) => {
        const actions = await renderOnScreen(width);
        const status = within(actions).getByRole("combobox", { name: "Change status" });
        const subtitlePill = within(actions).getByRole("button", { name: /available in 02:00/ });

        expect(within(actions).getByRole("button", { name: "No English subtitles found", hidden: true })).not.toBeVisible();
        expect(within(actions).getByRole("button", { name: "Copy link to First video" })).toBeVisible();
        expect(topOf(subtitlePill)).toBe(topOf(status));
        expect(within(actions).getByText(/1:26:33/)).toBeVisible();

        const [firstCard, secondCard] = [screen.getByTestId("link-card-1"), screen.getByTestId("link-card-2")];
        const sideBySide = topOf(firstCard) === topOf(secondCard);
        expect(sideBySide).toBe(columns === 2);
    });

    // The player look only changes the background: icons keep shadcn's size for each button size.
    it("keeps shadcn's icon sizes in the controls on the thumbnail", async () => {
        const actions = await renderOnScreen(1024);

        const icons = within(actions).getByRole("button", { name: "Copy link to First video" }).querySelectorAll("svg");
        expect(icons).toHaveLength(1);
        // size="icon-sm"
        expect(icons[0].getBoundingClientRect().width).toBe(16);
        const pillIcons = within(actions).getByRole("button", { name: /available in 02:00/ }).querySelectorAll("svg");
        for (const icon of pillIcons) {
            // size="sm"
            expect(icon.getBoundingClientRect().width).toBe(14);
        }
    });
});
