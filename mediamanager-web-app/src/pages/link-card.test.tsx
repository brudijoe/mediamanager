import { createEvent, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { userEvent as browserUserEvent } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LinkDetailsInput, LinkDto, LinkRowProps } from "@/types/types";
import { LinkCard } from "./link-card";

function timestampBoxes(dialog: HTMLElement) {
    const group = within(dialog).getByRole("group", { name: "Resume time" });
    return within(group).getAllByRole("textbox");
}

/** The digits of all timestamp boxes, e.g. "1538" for 15:38. */
function timestampValue(dialog: HTMLElement) {
    return timestampBoxes(dialog).map((box) => (box as HTMLInputElement).value).join("");
}

/** Types a whole timestamp, starting in the first box. */
async function typeTimestamp(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement, digits: string) {
    await user.click(timestampBoxes(dialog)[0]);
    await user.keyboard(digits);
}

/** Pastes a time into the first box. Chrome ignores clipboard data of a new paste event, so attach it by hand. */
function pasteTimestamp(dialog: HTMLElement, text: string) {
    const firstBox = timestampBoxes(dialog)[0];
    const pasteEvent = createEvent.paste(firstBox);
    Object.defineProperty(pasteEvent, "clipboardData", { value: { getData: () => text } });
    fireEvent(firstBox, pasteEvent);
}

vi.mock("@/hooks/useKeywords", async () => {
    const { testKeywords } = await import("@/testing/keyword-fixtures");
    return { useKeywords: () => ({ data: testKeywords, isPending: false, isError: false }) };
});

// The details dialog counts how often members appear: SooMin is in no video, Member 3 in two.
vi.mock("@/hooks/useLinks", () => ({
    useLinks: () => ({
        data: [{ members: [{ id: 3 }] }, { members: [{ id: 3 }, { id: 5 }] }],
        isPending: false,
        isError: false,
    }),
}));

vi.mock("@/hooks/useArtists", () => ({
    useArtists: () => ({
        data: [{
            id: 1,
            name: "tripleS",
            genre: "K-Pop",
            members: [
                { id: 1, artistId: 1, name: "SooMin", status: "active", aliases: ["Soomin"] },
                { id: 2, artistId: 1, name: "Member 2", status: "active", aliases: [] },
                { id: 3, artistId: 1, name: "Member 3", status: "active", aliases: [] },
                { id: 4, artistId: 1, name: "Member 4", status: "active", aliases: [] },
                { id: 5, artistId: 1, name: "Member 5", status: "active", aliases: [] },
            ],
        }, {
            id: 2,
            name: "IVE",
            genre: "K-Pop",
            members: [
                { id: 10, artistId: 2, name: "Gaeul", status: "active", aliases: [] },
                { id: 11, artistId: 2, name: "Rei", status: "active", aliases: [] },
            ],
        }],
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
    description: "A funny clip",
    channelName: "Example Channel",
    channelId: "UCExampleChannelId",
    publishedAt: "2026-11-30",
    englishSubtitles: false,
    subtitleCheckedAt: "2026-01-01T00:00:00.000Z",
    subtitleCheckFailed: false,
    positionSeconds: null,
    durationSeconds: 1593,
    rating: 8,
    status: "to-watch",
    artistId: 1,
    artistName: "tripleS",
    artistGenre: "K-Pop",
    isCollaboration: true,
    keywords: ["funny"],
    members: [{
        id: 1,
        name: "SooMin",
        status: "active",
        aliases: ["Soomin"],
        artistName: "tripleS",
    }],
    highlights: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

function renderCard(overrides: Partial<LinkRowProps> = {}) {
    const props: LinkRowProps = {
        link,
        fetchedAt: Date.now(),
        isDeleting: false,
        isRefreshing: false,
        refreshError: null,
        isSavingDetails: false,
        detailsError: null,
        onDelete: vi.fn(),
        onRefresh: vi.fn(),
        onSaveDetails: vi.fn(),
        ...overrides,
    };

    return { ...render(<LinkCard {...props} />), props };
}

async function chooseOption(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
    await user.click(screen.getByLabelText(label));
    await user.click(await screen.findByRole("option", { name: option }));
}

describe("LinkCard", () => {
    it("shows the channel and title together with a high-quality thumbnail", () => {
        renderCard({
            link: { ...link, englishSubtitles: true },
        });
        const card = screen.getByTestId("link-card-1");

        expect(within(card).getByRole("button", { name: "Example Channel" })).toBeInTheDocument();
        expect(within(card).getByText("First video")).toBeInTheDocument();
        expect(within(card).getByRole("img", { name: "Thumbnail for First video" })).toHaveAttribute(
            "src",
            "https://i.ytimg.com/vi/first/maxresdefault.jpg",
        );
        expect(within(card).getByRole("img", { name: "English subtitles available" })).toBeInTheDocument();
    });

    it.each([
        { englishSubtitles: true, subtitleCheckFailed: false, name: "English subtitles available", color: "text-success" },
        { englishSubtitles: null, subtitleCheckFailed: true, name: "Subtitle check unavailable", color: "text-warning" },
        { englishSubtitles: false, subtitleCheckFailed: false, name: "No English subtitles found", color: "text-destructive" },
    ])("colors the subtitle status like a traffic light: $name", ({ englishSubtitles, subtitleCheckFailed, name, color }) => {
        renderCard({ link: { ...link, englishSubtitles, subtitleCheckFailed } });

        const pill = screen.getByTestId("link-card-actions").querySelector(`[aria-label^="${name}"]`);
        // The status icon is the second icon, after the captions icon.
        expect(pill?.querySelectorAll("svg")[1]).toHaveClass(color);
    });

    it("copies the video link from the action row", async () => {
        const user = userEvent.setup();
        const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
        renderCard();

        const actions = screen.getByTestId("link-card-actions");
        await user.click(within(actions).getByRole("button", { name: "Copy link to First video" }));

        expect(writeText).toHaveBeenCalledWith("https://youtube.com/watch?v=first");
        expect(await within(actions).findByRole("button", { name: "Link copied" })).toBeInTheDocument();
        writeText.mockRestore();
    });

    it("uses the YouTube red for the watch progress bar", () => {
        renderCard({ link: { ...link, status: "watching", positionSeconds: 60 } });

        const progress = screen.getByRole("progressbar", { name: "Watch progress" });
        // Tests run without the app stylesheet, so check the class instead of the computed color.
        expect(progress).toHaveClass("[&_[data-slot=progress-indicator]]:bg-youtube");
    });

    it("shows available subtitles as a non-clickable pill", () => {
        renderCard({ link: { ...link, englishSubtitles: true } });

        expect(screen.getByRole("img", { name: "English subtitles available" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Refresh subtitles/ })).not.toBeInTheDocument();
    });

    it("lets the user refresh missing subtitles from the subtitle pill", async () => {
        const user = userEvent.setup();
        const { props } = renderCard();

        // The pill is the only refresh action on the card.
        expect(screen.getAllByRole("button", { name: /Refresh subtitles/ })).toHaveLength(1);
        await user.click(within(screen.getByTestId("link-card-actions"))
            .getByRole("button", { name: "No English subtitles found. Refresh subtitles" }));
        expect(props.onRefresh).toHaveBeenCalledOnce();
    });

    it("lets the user refresh subtitles that were not checked yet", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ link: { ...link, englishSubtitles: null } });

        await user.click(screen.getByRole("button", { name: "Subtitle status not checked yet. Refresh subtitles" }));
        expect(props.onRefresh).toHaveBeenCalledOnce();
    });

    it("shows the status as a select", () => {
        renderCard({ link: { ...link, status: "watching" } });

        expect(screen.getByLabelText("Change status")).toHaveAttribute("role", "combobox");
    });

    it("shows the current status and marks it as selected in the status menu", async () => {
        const user = userEvent.setup();
        renderCard({ link: { ...link, status: "watching" } });

        const statusSelect = screen.getByLabelText("Change status");
        expect(statusSelect).toHaveTextContent("Watching");

        await user.click(statusSelect);

        expect(await screen.findByRole("group", { name: "Status" })).toBeInTheDocument();
        expect(screen.getByRole("option", { name: "Watching" })).toHaveAttribute("aria-selected", "true");
    });

    it("requires a rating, artist, and description before saving a watched video", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ link: { ...link, rating: null, status: "to-watch" } });

        await chooseOption(user, "Change status", "Watched");

        const ratingOptions = screen.getAllByRole("radio");
        expect(ratingOptions).toHaveLength(4);
        expect(ratingOptions[0]).toHaveAccessibleName("7 Gut");
        // The options use the same rating badge as the artist video table.
        expect(within(ratingOptions[3]).getByLabelText("Rating 10")).toHaveAttribute("data-slot", "badge");
        expect(screen.getByRole("radiogroup", { name: "Rating" })).toHaveAttribute("aria-required", "true");
        expect(screen.getByLabelText("Artist")).toHaveAttribute("aria-required", "true");
        expect(screen.getByLabelText("Description")).toBeRequired();
        expect(props.onSaveDetails).not.toHaveBeenCalled();
    });

    it("requires at least one member before saving a watched video", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({
            link: { ...link, description: null, members: [], rating: null, status: "to-watch" },
        });

        await chooseOption(user, "Change status", "Watched");
        await user.type(screen.getByLabelText("Description"), "Doing each others make up");
        await user.click(screen.getByRole("radio", { name: "10 Meisterwerk" }));
        await user.click(screen.getByRole("button", { name: "Save as watched" }));

        expect(screen.getByRole("alert")).toHaveTextContent(
            "Select at least one member when a video is marked as watched.",
        );
        expect(props.onSaveDetails).not.toHaveBeenCalled();

        await user.click(screen.getByRole("checkbox", { name: /SooMin/ }));
        await user.click(screen.getByRole("button", { name: "Save as watched" }));

        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({
                description: "Doing each others make up",
                memberIds: [1],
            }),
            expect.any(Function),
        );
    });

    it("selects and deselects all available members", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({
            link: { ...link, members: [link.members[0]], status: "to-watch" },
        });

        await chooseOption(user, "Change status", "Watched");

        const selectAll = screen.getByRole("checkbox", { name: "Select all members (5)" });
        expect(selectAll).toHaveAttribute("aria-checked", "mixed");

        await user.click(selectAll);
        expect(selectAll).toHaveAttribute("aria-checked", "true");
        await user.click(selectAll);
        expect(selectAll).toHaveAttribute("aria-checked", "false");
        await user.click(selectAll);
        await user.click(screen.getByRole("button", { name: "Save as watched" }));

        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({ memberIds: [1, 2, 3, 4, 5] }),
            expect.any(Function),
        );
    });

    it("shows only the members of artists added to a collaboration", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ link: { ...link, status: "to-watch" } });

        await chooseOption(user, "Change status", "Watched");
        expect(screen.queryByRole("checkbox", { name: "Gaeul" })).not.toBeInTheDocument();

        await chooseOption(user, "Add artist to the collaboration", "IVE");
        expect(screen.getByRole("checkbox", { name: "Select all members (2)" })).toBeInTheDocument();

        await user.click(screen.getByRole("checkbox", { name: "Gaeul" }));
        await user.click(screen.getByRole("button", { name: "Save as watched" }));

        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({ isCollaboration: true, memberIds: [1, 10] }),
            expect.any(Function),
        );
    });

    it("removes a collaboration artist together with its selected members", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({
            link: {
                ...link,
                status: "to-watch",
                members: [
                    link.members[0],
                    { id: 10, name: "Gaeul", status: "active", aliases: [], artistName: "IVE" },
                ],
            },
        });

        await chooseOption(user, "Change status", "Watched");
        // The IVE group appears on its own because one of its members is already selected.
        expect(screen.getByRole("checkbox", { name: "Gaeul" })).toBeChecked();

        await user.click(screen.getByRole("button", { name: "Remove IVE" }));
        expect(screen.queryByRole("checkbox", { name: "Gaeul" })).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Save as watched" }));
        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({ memberIds: [1] }),
            expect.any(Function),
        );
    });

    it("hides the collaboration artist picker for a single-artist video", async () => {
        const user = userEvent.setup();
        renderCard({ link: { ...link, isCollaboration: false, status: "to-watch" } });

        await chooseOption(user, "Change status", "Watched");

        expect(screen.queryByLabelText("Add artist to the collaboration")).not.toBeInTheDocument();
        expect(screen.getByRole("checkbox", { name: "Select all members (5)" })).toBeInTheDocument();
    });

    it("saves editable details and closes after success", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ link: { ...link, rating: null, status: "to-watch" } });

        await chooseOption(user, "Change status", "Watched");
        await user.clear(screen.getByLabelText("Description"));
        await user.type(screen.getByLabelText("Description"), "Updated description");
        await user.click(screen.getByRole("radio", { name: "9 Perfekt" }));
        await user.click(screen.getByRole("button", { name: "Save as watched" }));

        expect(props.onSaveDetails).toHaveBeenCalledWith({
            description: "Updated description",
            publishedAt: "2026-11-30",
            rating: 9,
            status: "watched",
            artistId: 1,
            isCollaboration: true,
            memberIds: [1],
            keywords: ["funny"],
        }, expect.any(Function));
    });

    it("shows highlight keywords as locked and only saves the keywords of the video", async () => {
        const user = userEvent.setup();
        const highlight = {
            id: 5,
            linkId: 1,
            description: "Sad moment",
            positionSeconds: 30,
            keywords: ["sad"],
            members: [],
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        };
        // "sad" was also saved on the video before highlight keywords were added automatically.
        const { props } = renderCard({
            link: { ...link, rating: null, status: "to-watch", keywords: ["funny", "sad"], highlights: [highlight] },
        });

        await chooseOption(user, "Change status", "Watched");
        const sad = screen.getByRole("checkbox", { name: "sad" });
        expect(sad).toBeChecked();
        expect(sad).toHaveAttribute("aria-disabled", "true");
        expect(screen.getByText("Keywords of highlights are added automatically and can only be changed there."))
            .toBeInTheDocument();

        await user.click(screen.getByRole("checkbox", { name: "cute" }));
        await user.click(screen.getByRole("radio", { name: "9 Perfekt" }));
        await user.click(screen.getByRole("button", { name: "Save as watched" }));

        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({ keywords: ["funny", "cute"] }),
            expect.any(Function),
        );
    });

    it("lists the members who are in the most videos first", async () => {
        const user = userEvent.setup();
        renderCard({ link: { ...link, rating: null, status: "to-watch" } });

        await chooseOption(user, "Change status", "Watched");
        const names = screen.getAllByRole("checkbox")
            .map((checkbox) => checkbox.parentElement?.textContent ?? "")
            .filter((text) => /^(SooMin|Member \d)/.test(text));
        expect(names.slice(0, 5)).toEqual(["Member 3", "Member 5", "SooMin", "Member 2", "Member 4"]);
    });

    it("uses the channel and title as description and restores the previous text", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({
            link: { ...link, description: "My note", rating: null, status: "watching" },
        });

        await chooseOption(user, "Change status", "Watched");
        const useTitle = screen.getByRole("checkbox", { name: "Use channel and title as description" });
        expect(useTitle).not.toBeChecked();

        await user.click(useTitle);
        expect(screen.getByLabelText("Description")).toHaveValue("Example Channel - First video");
        expect(useTitle).toBeChecked();

        await user.click(useTitle);
        expect(screen.getByLabelText("Description")).toHaveValue("My note");

        await user.click(useTitle);
        await user.click(screen.getByRole("radio", { name: "7 Gut" }));
        await user.click(screen.getByRole("button", { name: "Save as watched" }));

        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({ description: "Example Channel - First video" }),
            expect.any(Function),
        );
    });

    it("unchecks the title option once the description is edited", async () => {
        const user = userEvent.setup();
        renderCard({ link: { ...link, description: null, rating: null, status: "watching" } });

        await chooseOption(user, "Change status", "Watched");
        const useTitle = screen.getByRole("checkbox", { name: "Use channel and title as description" });
        await user.click(useTitle);
        await user.type(screen.getByLabelText("Description"), " (part 1)");

        expect(useTitle).not.toBeChecked();
        expect(screen.getByLabelText("Description")).toHaveValue("Example Channel - First video (part 1)");
    });

    it("disables the title option when the video has no title", async () => {
        const user = userEvent.setup();
        renderCard({ link: { ...link, title: null, rating: null, status: "watching" } });

        await chooseOption(user, "Change status", "Watched");

        // Base UI renders the checkbox as a span, so it marks disabled with aria-disabled.
        expect(screen.getByRole("checkbox", { name: "Use channel and title as description" }))
            .toHaveAttribute("aria-disabled", "true");
    });

    it("requires a publication date when YouTube did not provide one", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ link: { ...link, publishedAt: null } });

        await chooseOption(user, "Change status", "Watched");
        const dateInput = screen.getByLabelText("Published on");
        expect(dateInput).toBeRequired();
        expect(dateInput).toHaveValue("");

        await user.click(screen.getByRole("button", { name: "Save as watched" }));
        expect(props.onSaveDetails).not.toHaveBeenCalled();

        fireEvent.change(dateInput, { target: { value: "2025-12-01" } });
        await user.click(screen.getByRole("button", { name: "Save as watched" }));

        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({ publishedAt: "2025-12-01" }),
            expect.any(Function),
        );
    });

    it("hides the publication date when YouTube already provided one", async () => {
        const user = userEvent.setup();
        renderCard();

        await chooseOption(user, "Change status", "Watched");

        expect(screen.queryByLabelText("Published on")).not.toBeInTheDocument();
    });

    it("changes to watching immediately without asking for details", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ link: { ...link, rating: null, status: "to-watch" } });

        await chooseOption(user, "Change status", "Watching");

        expect(props.onSaveDetails).toHaveBeenCalledWith({
            description: link.description,
            publishedAt: link.publishedAt,
            rating: null,
            status: "watching",
            artistId: link.artistId,
            isCollaboration: link.isCollaboration,
            memberIds: [1],
            keywords: link.keywords,
        }, expect.any(Function));
    });

    it("shows a clear status when the subtitle check fails", () => {
        renderCard({
            link: {
                ...link,
                englishSubtitles: null,
                subtitleCheckedAt: null,
                subtitleCheckFailed: true,
            },
        });

        expect(screen.getByRole("button", { name: "Subtitle check unavailable. Refresh subtitles" })).toBeEnabled();
    });

    it("shows missing metadata clearly and lets the user refresh it", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({
            link: { ...link, title: null, channelName: null },
        });

        expect(screen.getByText("Channel unavailable")).toBeInTheDocument();
        expect(screen.getByText("Video title unavailable")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Video title unavailable" })).not.toBeInTheDocument();
        expect(screen.getByText(link.url)).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "No English subtitles found. Refresh subtitles" }));
        expect(props.onRefresh).toHaveBeenCalledOnce();
    });

    it("disables refresh and shows the remaining cooldown", () => {
        renderCard({ link: { ...link, refreshRemainingMs: 120_000 } });

        const button = screen.getByRole("button", {
            name: "No English subtitles found. Refresh subtitles, available in 02:00",
        });
        expect(button).toBeDisabled();
        expect(button).toHaveTextContent("02:00");
    });

    it("restarts the countdown when the server refresh duration changes", () => {
        const { rerender, props } = renderCard({ link: { ...link, refreshRemainingMs: 120_000 } });

        expect(screen.getByRole("button", { name: /available in 02:00/ })).toBeDisabled();

        rerender(<LinkCard {...props} link={{ ...link, refreshRemainingMs: 60_000 }} />);

        expect(screen.getByRole("button", { name: /available in 01:00/ })).toBeDisabled();
    });

    it("counts the cooldown from when the data was loaded, not from when the card mounts", () => {
        // Cached data loaded a minute ago, e.g. shown again after switching tabs.
        renderCard({
            fetchedAt: Date.now() - 60_000,
            link: { ...link, refreshRemainingMs: 300_000 },
        });

        expect(screen.getByRole("button", { name: /available in 04:00/ })).toBeDisabled();
    });

    it("enables refresh again when the cooldown already ended while the data was cached", () => {
        renderCard({
            fetchedAt: Date.now() - 600_000,
            link: { ...link, refreshRemainingMs: 300_000 },
        });

        expect(screen.getByRole("button", { name: "No English subtitles found. Refresh subtitles" })).toBeEnabled();
    });

    it("shows a refresh error and progress state", () => {
        renderCard({
            isRefreshing: true,
            refreshError: "Video metadata could not be refreshed. YouTube is unavailable.",
        });

        expect(screen.getByRole("button", { name: "Checking subtitles" })).toBeDisabled();
        expect(screen.getByRole("alert")).toHaveTextContent("Video metadata could not be refreshed. YouTube is unavailable.");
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

    it("does not make the video title open YouTube", () => {
        renderCard();

        expect(screen.getByText("First video")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "First video" })).not.toBeInTheDocument();
    });

    it("keeps the channel name non-interactive until its channel ID is available", () => {
        renderCard({ link: { ...link, channelId: null } });

        expect(screen.getByText("Example Channel")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Example Channel" })).not.toBeInTheDocument();
    });

    it("confirms before opening the channel on YouTube", async () => {
        const user = userEvent.setup();
        renderCard();

        await user.click(screen.getByRole("button", { name: "Example Channel" }));
        const dialog = screen.getByRole("dialog");
        expect(within(dialog).getByText("Continue watching on YouTube?")).toBeInTheDocument();
        expect(within(dialog).getByText(
            "You are about to leave Mediamanager and open Example Channel on YouTube.",
        )).toBeInTheDocument();
        expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeInTheDocument();
        expect(within(dialog).getByRole("link", { name: "Continue to YouTube" })).toHaveAttribute(
            "href",
            "https://www.youtube.com/channel/UCExampleChannelId",
        );
    });

    it("resumes a watching video from a timestamp", async () => {
        const user = userEvent.setup();
        const onSaveDetails = vi.fn((_details: LinkDetailsInput, onSuccess: () => void) => onSuccess());
        const { props, rerender } = renderCard({
            link: { ...link, status: "watching" },
            onSaveDetails,
        });

        await user.click(screen.getByRole("button", { name: "Play First video" }));
        const dialog = screen.getByRole("dialog");
        expect(within(dialog).getByTestId("timestamp-duration")).toHaveTextContent("/ 26:33");

        expect(within(dialog).getByRole("button", { name: "Save position" })).toBeDisabled();

        await typeTimestamp(user, dialog, "2203");
        expect(within(dialog).getByRole("link", { name: "Continue to YouTube" }))
            .toHaveAttribute("href", "https://youtube.com/watch?v=first&t=1323");
        await user.click(within(dialog).getByRole("button", { name: "Save position" }));
        expect(props.onSaveDetails).toHaveBeenCalledWith({
            description: link.description,
            publishedAt: link.publishedAt,
            rating: link.rating,
            status: "watching",
            artistId: link.artistId,
            isCollaboration: link.isCollaboration,
            memberIds: [1],
            keywords: link.keywords,
            positionSeconds: 1323,
        }, expect.any(Function));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

        rerender(<LinkCard {...props} link={{ ...props.link, positionSeconds: 1323 }} />);
        expect(screen.getByTitle("Saved watch position")).toHaveTextContent("22:03 / 26:33");
        await user.click(screen.getByRole("button", { name: "Play First video" }));
        expect(within(screen.getByRole("dialog")).getByRole("link", { name: "Continue to YouTube" })).toHaveAttribute(
            "href",
            "https://youtube.com/watch?v=first&t=1323",
        );
    });

    describe("resume time from a YouTube link", () => {
        const videoUrl = "https://www.youtube.com/watch?v=hnd_600CsKk";

        async function openResumeDialog(user: ReturnType<typeof userEvent.setup>) {
            renderCard({ link: { ...link, url: videoUrl, status: "watching", positionSeconds: 60 } });
            await user.click(screen.getByRole("button", { name: "Play First video" }));
            return screen.getByRole("dialog", { name: "Continue watching on YouTube?" });
        }

        async function pasteLink(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement, text: string) {
            await user.click(within(dialog).getByLabelText("YouTube link with time (optional)"));
            await user.paste(text);
        }

        it("takes the time from a link to the same video", async () => {
            const user = userEvent.setup();
            const dialog = await openResumeDialog(user);

            await pasteLink(user, dialog, "https://www.youtube.com/watch?v=hnd_600CsKk&t=926s");

            expect(timestampValue(dialog)).toBe("1526");
            expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
            expect(within(dialog).getByRole("button", { name: "Save position" })).toBeEnabled();
            expect(within(dialog).getByRole("link", { name: "Continue to YouTube" }))
                .toHaveAttribute("href", "https://www.youtube.com/watch?v=hnd_600CsKk&t=926");
        });

        it("also accepts short links with a minutes-and-seconds time", async () => {
            const user = userEvent.setup();
            const dialog = await openResumeDialog(user);

            await pasteLink(user, dialog, "https://youtu.be/hnd_600CsKk?t=15m26s");

            expect(timestampValue(dialog)).toBe("1526");
        });

        it("says that the links do not match when the link is for another video", async () => {
            const user = userEvent.setup();
            const dialog = await openResumeDialog(user);

            await pasteLink(user, dialog, "https://www.youtube.com/watch?v=otherVideo1&t=926s");

            expect(within(dialog).getByRole("alert"))
                .toHaveTextContent("The links do not match: this link belongs to a different video.");
            expect(timestampValue(dialog)).toBe("0100");
        });

        it.each([
            ["not a link", "This is not a YouTube video link."],
            ["https://www.youtube.com/watch?v=hnd_600CsKk", "This link has no time"],
            ["https://www.youtube.com/watch?v=hnd_600CsKk&t=5000s", "The time in this link is later than the video (26:33)."],
        ])("rejects %s", async (text, message) => {
            const user = userEvent.setup();
            const dialog = await openResumeDialog(user);

            await pasteLink(user, dialog, text);

            expect(within(dialog).getByRole("alert")).toHaveTextContent(message);
            expect(timestampValue(dialog)).toBe("0100");
        });

        it("clears the error when the field is emptied and starts empty next time", async () => {
            const user = userEvent.setup();
            const dialog = await openResumeDialog(user);
            const field = within(dialog).getByLabelText("YouTube link with time (optional)");

            await pasteLink(user, dialog, "not a link");
            await user.clear(field);
            expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();

            await pasteLink(user, dialog, "not a link");
            await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
            await user.click(screen.getByRole("button", { name: "Play First video" }));
            const reopened = screen.getByRole("dialog", { name: "Continue watching on YouTube?" });
            expect(within(reopened).getByLabelText("YouTube link with time (optional)")).toHaveValue("");
            expect(within(reopened).queryByRole("alert")).not.toBeInTheDocument();
        });
    });

    describe("continue to YouTube", () => {
        // The link opens a new tab. Block that in tests; the click handlers still run.
        function blockNavigation(event: MouseEvent) {
            event.preventDefault();
        }
        beforeEach(() => window.addEventListener("click", blockNavigation, true));
        afterEach(() => window.removeEventListener("click", blockNavigation, true));

        it("saves a changed position and closes the dialog once it is saved", async () => {
            const user = userEvent.setup();
            const onSaveDetails = vi.fn((_details: LinkDetailsInput, onSuccess: () => void) => onSuccess());
            renderCard({ link: { ...link, status: "watching" }, onSaveDetails });

            await user.click(screen.getByRole("button", { name: "Play First video" }));
            const dialog = screen.getByRole("dialog");
            await typeTimestamp(user, dialog, "2203");
            await user.click(within(dialog).getByRole("link", { name: "Continue to YouTube" }));

            expect(onSaveDetails).toHaveBeenCalledWith(
                expect.objectContaining({ positionSeconds: 1323 }),
                expect.any(Function),
            );
            await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        });

        it("keeps the dialog open and shows the error when saving fails", async () => {
            const user = userEvent.setup();
            // Never calls onSuccess, like a failed save.
            const onSaveDetails = vi.fn();
            const { props, rerender } = renderCard({ link: { ...link, status: "watching" }, onSaveDetails });

            await user.click(screen.getByRole("button", { name: "Play First video" }));
            await typeTimestamp(user, screen.getByRole("dialog"), "2203");
            await user.click(within(screen.getByRole("dialog")).getByRole("link", { name: "Continue to YouTube" }));
            rerender(<LinkCard {...props} detailsError="The position could not be saved." />);

            expect(onSaveDetails).toHaveBeenCalledOnce();
            expect(within(screen.getByRole("dialog")).getByRole("alert"))
                .toHaveTextContent("The position could not be saved.");
        });

        it("does not save again when the position did not change", async () => {
            const user = userEvent.setup();
            const onSaveDetails = vi.fn();
            renderCard({ link: { ...link, status: "watching", positionSeconds: 60 }, onSaveDetails });

            await user.click(screen.getByRole("button", { name: "Play First video" }));
            await user.click(within(screen.getByRole("dialog")).getByRole("link", { name: "Continue to YouTube" }));

            expect(onSaveDetails).not.toHaveBeenCalled();
            // The dialog is removed after its closing animation, so wait for it.
            await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        });
    });

    it("requires a valid timestamp before resuming", async () => {
        const user = userEvent.setup();
        renderCard({ link: { ...link, status: "watching" } });

        expect(screen.getByTitle("Saved watch position")).toHaveTextContent("00:00 / 26:33");
        await user.click(screen.getByRole("button", { name: "Play First video" }));
        const dialog = screen.getByRole("dialog");
        expect(timestampValue(dialog)).toBe("0000");
        const continueLink = within(dialog).getByRole("link", { name: "Continue to YouTube" });
        expect(continueLink).toHaveAttribute("href", "https://youtube.com/watch?v=first&t=0");
        expect(continueLink).not.toHaveAttribute("aria-disabled", "true");

        // A cleared box leaves the time incomplete.
        await user.click(timestampBoxes(dialog)[3]);
        await user.keyboard("{Backspace}");
        expect(continueLink).toHaveAttribute("aria-disabled", "true");
        expect(within(dialog).getByRole("button", { name: "Save position" })).toBeDisabled();
    });

    it("corrects a typed timestamp later than the video duration", async () => {
        const user = userEvent.setup();
        renderCard({ link: { ...link, status: "watching" } });

        await user.click(screen.getByRole("button", { name: "Play First video" }));
        const dialog = screen.getByRole("dialog");
        await typeTimestamp(user, dialog, "2634");

        expect(timestampValue(dialog)).toBe("2633");
        expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
    });

    it("corrects a pasted timestamp later than the video duration", async () => {
        const user = userEvent.setup();
        renderCard({ link: { ...link, status: "watching" } });

        await user.click(screen.getByRole("button", { name: "Play First video" }));
        const dialog = screen.getByRole("dialog");
        pasteTimestamp(dialog, "26:34");

        expect(timestampValue(dialog)).toBe("2633");
        expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
    });

    it("does not accept a saved position later than the video duration", async () => {
        const user = userEvent.setup();
        // E.g. the duration was wrong when the position was saved.
        renderCard({ link: { ...link, status: "watching", positionSeconds: 26 * 60 + 40 } });

        await user.click(screen.getByRole("button", { name: "Play First video" }));
        const dialog = screen.getByRole("dialog");

        expect(within(dialog).getByRole("alert")).toHaveTextContent("The timestamp must not be later than 26:33.");
        expect(within(dialog).getByRole("button", { name: "Save position" })).toBeDisabled();
    });

    it("adds hour digits for videos of an hour or longer", async () => {
        const user = userEvent.setup();
        renderCard({ link: { ...link, status: "watching", durationSeconds: 3725, positionSeconds: 60 } });

        await user.click(screen.getByRole("button", { name: "Play First video" }));
        const dialog = screen.getByRole("dialog");

        expect(timestampValue(dialog)).toBe("00100");
        expect(within(dialog).getByTestId("timestamp-duration")).toHaveTextContent("/ 1:02:05");
    });

    it("focuses the first digit that can still move the time forward", async () => {
        const user = userEvent.setup();
        // 16:27 of 19:52: the "1" could only go back to 06:27, so the "6" is focused.
        renderCard({ link: { ...link, status: "watching", durationSeconds: 19 * 60 + 52, positionSeconds: 16 * 60 + 27 } });

        await user.click(screen.getByRole("button", { name: "Play First video" }));
        const dialog = screen.getByRole("dialog");

        await waitFor(() => expect(timestampBoxes(dialog)[1]).toHaveFocus());
        await user.keyboard("8");
        expect(timestampValue(dialog)).toBe("1827");
    });

    it("leaves the timestamp boxes once the last digit is typed", async () => {
        const user = userEvent.setup();
        renderCard({ link: { ...link, status: "watching" } });

        await user.click(screen.getByRole("button", { name: "Play First video" }));
        const dialog = screen.getByRole("dialog");
        await typeTimestamp(user, dialog, "2203");

        expect(dialog).toBeInTheDocument();
        for (const box of timestampBoxes(dialog)) {
            expect(box).not.toHaveFocus();
        }
    });

    it("refreshes duration for a watching video when it is missing", async () => {
        const onRefresh = vi.fn();
        renderCard({
            link: { ...link, status: "watching", durationSeconds: null },
            onRefresh,
        });

        await waitFor(() => expect(onRefresh).toHaveBeenCalledOnce());
    });

    it("does not show the watch position unless the video is being watched", () => {
        renderCard();

        expect(screen.queryByTitle("Saved watch position")).not.toBeInTheDocument();
        expect(screen.queryByRole("progressbar", { name: "Watch progress" })).not.toBeInTheDocument();
    });

    it("shows status, copy link, subtitle status, and watch position on the thumbnail", () => {
        renderCard({ link: { ...link, status: "watching", englishSubtitles: true } });
        const thumbnail = screen.getByTestId("link-card-thumbnail");
        const actions = screen.getByTestId("link-card-actions");

        expect(thumbnail).toContainElement(actions);
        expect(within(actions).getByRole("combobox", { name: "Change status" })).toBeInTheDocument();
        expect(within(actions).getByRole("button", { name: "Copy link to First video" })).toBeInTheDocument();
        expect(within(actions).getByRole("img", { name: "English subtitles available" })).toBeInTheDocument();
        expect(within(thumbnail).getByTitle("Saved watch position")).toHaveTextContent("00:00 / 26:33");
        expect(screen.queryByText("Change status")).not.toBeInTheDocument();
    });

    it("gives the controls on the thumbnail the dark player look", () => {
        renderCard({ link: { ...link, status: "watching", englishSubtitles: false } });
        const actions = screen.getByTestId("link-card-actions");

        const controls = [
            within(actions).getByRole("combobox", { name: "Change status" }),
            within(actions).getByTitle("Saved watch position"),
            within(actions).getByRole("button", { name: "Copy link to First video" }),
            within(actions).getByRole("button", { name: "No English subtitles found. Refresh subtitles" }),
            // The combined button for phones.
            within(actions).getByRole("button", { name: "No English subtitles found" }),
        ];
        for (const control of controls) {
            expect(control).toHaveClass("h-10", "dark:bg-player-control");
        }
    });

    it("keeps the plain look and the separate buttons when there is no thumbnail", () => {
        renderCard({ link: { ...link, thumbnailUrl: null } });
        const actions = screen.getByTestId("link-card-actions");

        // The row below the title has room to wrap, so it needs no combined button.
        expect(within(actions).queryByRole("button", { name: "No English subtitles found" })).not.toBeInTheDocument();

        expect(within(actions).getByRole("button", { name: "Copy link to First video" }))
            .not.toHaveClass("dark:bg-player-control");
    });

    it("opens the resume dialog only from the play button, not from the watch position", () => {
        renderCard({ link: { ...link, status: "watching" } });

        expect(screen.queryByRole("button", { name: "Continue watching from saved time" })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Play First video" })).toBeInTheDocument();
    });

    it("keeps the actions in a row and resumes from there when there is no thumbnail", async () => {
        const user = userEvent.setup();
        renderCard({ link: { ...link, status: "watching", thumbnailUrl: null, positionSeconds: 60 } });
        const actions = screen.getByTestId("link-card-actions");

        expect(within(actions).getByRole("combobox", { name: "Change status" })).toBeInTheDocument();
        expect(within(actions).getByRole("button", { name: "Copy link to First video" })).toBeInTheDocument();
        await user.click(within(actions).getByRole("button", { name: "Continue watching from saved time" }));
        expect(screen.getByRole("dialog", { name: "Continue watching on YouTube?" })).toBeInTheDocument();
    });

    it("shows the watch progress as a bar on the thumbnail", () => {
        renderCard({ link: { ...link, status: "watching", positionSeconds: 796 } });

        // 796 of 1593 seconds watched ≈ 50%.
        const progress = screen.getByRole("progressbar", { name: "Watch progress" });
        expect(Number(progress.getAttribute("aria-valuenow"))).toBeCloseTo(49.97, 1);
    });

    it("caps the watch progress at 100% when the position is past the end", () => {
        renderCard({ link: { ...link, status: "watching", positionSeconds: 5000 } });

        expect(screen.getByRole("progressbar", { name: "Watch progress" })).toHaveAttribute("aria-valuenow", "100");
    });

    it("hides the watch progress bar while the duration is unknown", () => {
        renderCard({ link: { ...link, status: "watching", durationSeconds: null, positionSeconds: 60 } });

        expect(screen.queryByRole("progressbar", { name: "Watch progress" })).not.toBeInTheDocument();
        expect(screen.getByTitle("Saved watch position")).toHaveTextContent("01:00");
    });

    it("omits the thumbnail when no thumbnail URL is available", () => {
        renderCard({ link: { ...link, thumbnailUrl: null } });

        expect(screen.queryByRole("img", { name: /thumbnail/i })).not.toBeInTheDocument();
    });

    describe("timeline", () => {
        it("sits above the controls with margins and rounded ends", () => {
            renderCard({ link: { ...link, status: "watching", positionSeconds: 60 } });
            const actions = screen.getByTestId("link-card-actions");
            const timeline = within(actions).getByRole("progressbar", { name: "Watch progress" });

            expect(timeline).toHaveClass("px-3");
            expect(timeline.compareDocumentPosition(within(actions).getByLabelText("Change status")))
                .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
            expect(timeline).toHaveClass("[&_[data-slot=progress-indicator]]:rounded-full");
        });

        it("lets hover and clicks on the timeline and above it reach the play button", () => {
            renderCard({ link: { ...link, status: "watching", positionSeconds: 60 } });
            const actions = screen.getByTestId("link-card-actions");
            const controlsRow = within(actions).getByLabelText("Change status").closest(".flex-wrap");

            // Tests run without the app stylesheet, so check the classes instead of the computed style.
            expect(actions).toHaveClass("pointer-events-none");
            expect(screen.getByRole("progressbar", { name: "Watch progress" })).toHaveClass("pointer-events-none");
            expect(controlsRow).toHaveClass("pointer-events-auto");
        });

        it("ends the play area exactly at the lower edge of the timeline", async () => {
            // Real hit testing needs the real layout, so load the app styles for this test only.
            await import("@/index.css");
            renderCard({ link: { ...link, status: "watching", positionSeconds: 60 } });
            const playButton = screen.getByRole("button", { name: "Play First video" });
            const track = screen.getByRole("progressbar", { name: "Watch progress" })
                .querySelector("[data-slot=progress-track]") as HTMLElement;
            const { bottom, left, width } = track.getBoundingClientRect();
            const x = left + width / 2;

            expect(playButton).toContainElement(document.elementFromPoint(x, bottom - 1) as HTMLElement);
            expect(playButton).not.toContainElement(document.elementFromPoint(x, bottom + 1) as HTMLElement);
        });

        it("keeps the edges around the controls row out of the play area", async () => {
            await import("@/index.css");
            renderCard({ link: { ...link, status: "watching", positionSeconds: 60 } });
            const playButton = screen.getByRole("button", { name: "Play First video" });
            const thumbnail = screen.getByTestId("link-card-thumbnail").getBoundingClientRect();
            const track = screen.getByRole("progressbar", { name: "Watch progress" })
                .querySelector("[data-slot=progress-track]") as HTMLElement;
            const belowTimeline = track.getBoundingClientRect().bottom + 1;

            const edgePoints = [
                { x: thumbnail.left + 1, y: belowTimeline },
                { x: thumbnail.right - 1, y: belowTimeline },
                { x: thumbnail.left + 1, y: thumbnail.bottom - 1 },
                { x: thumbnail.left + thumbnail.width / 2, y: thumbnail.bottom - 1 },
                { x: thumbnail.right - 1, y: thumbnail.bottom - 1 },
            ];
            for (const { x, y } of edgePoints) {
                expect(playButton).not.toContainElement(document.elementFromPoint(x, y) as HTMLElement);
            }
        });

        it("doubles the timeline height upwards while the play area is hovered", async () => {
            await import("@/index.css");
            renderCard({ link: { ...link, status: "watching", positionSeconds: 60 } });
            const track = screen.getByRole("progressbar", { name: "Watch progress" })
                .querySelector("[data-slot=progress-track]") as HTMLElement;
            const before = track.getBoundingClientRect();

            // The real browser mouse, because only it triggers the CSS :hover state.
            await browserUserEvent.hover(screen.getByRole("button", { name: "Play First video" }));
            // Wait for the transition to finish before measuring.
            await waitFor(() => expect(track.getBoundingClientRect().height).toBeCloseTo(before.height * 2, 0));
            expect(track.getBoundingClientRect().bottom).toBeCloseTo(before.bottom, 0);
        });

        it("turns the play icon red while the play area is hovered", () => {
            renderCard({ link: { ...link, status: "watching", positionSeconds: 60 } });
            const playIcon = screen.getByRole("button", { name: "Play First video" }).querySelector("svg")?.parentElement;

            expect(playIcon).toHaveClass("group-hover/play:bg-youtube");
        });
    });

    describe("play button", () => {
        it("only shows the play button for videos that are being watched", () => {
            renderCard({ link: { ...link, status: "to-watch" } });

            expect(screen.queryByRole("button", { name: "Play First video" })).not.toBeInTheDocument();
        });

        it("asks to continue watching on YouTube", async () => {
            const user = userEvent.setup();
            renderCard({ link: { ...link, status: "watching", positionSeconds: 60 } });

            await user.click(screen.getByRole("button", { name: "Play First video" }));

            const dialog = screen.getByRole("dialog", { name: "Continue watching on YouTube?" });
            expect(timestampValue(dialog)).toBe("0100");
        });
    });

});
