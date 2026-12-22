import { createEvent, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/hooks/query-keys";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import type { VideoDetailsInput, VideoRowProps } from "@/types/types";
import { testKeywords } from "@/testing/keyword-fixtures";
import { testVideo as video } from "@/testing/video-fixtures";
import { artistsHandler, makeArtist, makeMember } from "@/testing/msw/artists";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { pickDate } from "@/testing/pick-date";
import { VideoCard } from "./video-card";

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

/** The saved watch position on the thumbnail, e.g. "16:42 / 19:54". */
function positionButton() {
    return screen.getByRole("button", { name: /Change saved watch position/ });
}

/** Opens the dialog that only saves the watch position, from the position on the thumbnail. */
async function openPositionDialog(user: ReturnType<typeof userEvent.setup>) {
    await user.click(positionButton());
    return screen.getByRole("dialog", { name: "Save watch position" });
}

function videoMember(id: number) {
    return { id, name: `Member ${id}`, status: "active" as const, aliases: [], artistName: "tripleS" };
}

// What the details dialog loads besides the card's own video. It counts how
// often members appear: SooMin is in no video, Member 3 in two.
test.beforeEach(({ worker }) => {
    worker.use(
        ...createVideoBackend([
            { ...video, id: 101, members: [videoMember(3)] },
            { ...video, id: 102, members: [videoMember(3), videoMember(5)] },
        ]).handlers,
        ...createKeywordBackend(testKeywords).handlers,
        artistsHandler([
            makeArtist({
                id: 1,
                name: "tripleS",
                members: [
                    makeMember({ id: 1, artistId: 1, name: "SooMin", aliases: ["Soomin"] }),
                    makeMember({ id: 2, artistId: 1, name: "Member 2" }),
                    makeMember({ id: 3, artistId: 1, name: "Member 3" }),
                    makeMember({ id: 4, artistId: 1, name: "Member 4" }),
                    makeMember({ id: 5, artistId: 1, name: "Member 5" }),
                ],
            }),
            makeArtist({
                id: 2,
                name: "IVE",
                members: [
                    makeMember({ id: 10, artistId: 2, name: "Gaeul" }),
                    makeMember({ id: 11, artistId: 2, name: "Rei" }),
                ],
            }),
        ]),
    );
});

// The QueryClient of the card rendered last, so chooseWatched can wait for its data.
let queryClient: QueryClient;

function renderCard(overrides: Partial<VideoRowProps> = {}) {
    const props: VideoRowProps = {
        video,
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

    const result = renderWithQueryClient(<VideoCard {...props} />);
    queryClient = result.queryClient;
    return { ...result, props };
}

async function chooseOption(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
    await user.click(screen.getByLabelText(label));
    await user.click(await screen.findByRole("option", { name: option }));
}

/**
 * Opens the details dialog with "Watched" and waits until it has loaded the
 * artists, keywords, and all videos (for the member order). Checks before
 * that would see a half-empty dialog, and "not shown" would always pass.
 */
async function chooseWatched(user: ReturnType<typeof userEvent.setup>) {
    await chooseOption(user, "Change status", "Watched");
    await waitFor(() => {
        for (const key of [queryKeys.artists, queryKeys.keywords, queryKeys.videos]) {
            expect(queryClient.getQueryData(key)).toBeDefined();
        }
    });
}

describe("VideoCard", () => {
    test("shows the channel and title together with a high-quality thumbnail", () => {
        renderCard({
            video: { ...video, englishSubtitles: true },
        });
        const card = screen.getByTestId("video-card-1");

        expect(within(card).getByRole("button", { name: "Example Channel" })).toBeInTheDocument();
        expect(within(card).getByText("First video")).toBeInTheDocument();
        expect(within(card).getByRole("img", { name: "Thumbnail for First video" })).toHaveAttribute(
            "src",
            "https://i.ytimg.com/vi/first/maxresdefault.jpg",
        );
        expect(within(card).getByRole("img", { name: "English subtitles available" })).toBeInTheDocument();
    });

    test.each([
        { englishSubtitles: true, subtitleCheckFailed: false, name: "English subtitles available", color: "text-success" },
        { englishSubtitles: null, subtitleCheckFailed: true, name: "Subtitle check unavailable", color: "text-warning" },
        { englishSubtitles: false, subtitleCheckFailed: false, name: "No English subtitles found", color: "text-destructive" },
    ])("colors the subtitle status like a traffic light: $name", ({ englishSubtitles, subtitleCheckFailed, name, color }) => {
        renderCard({ video: { ...video, englishSubtitles, subtitleCheckFailed } });

        const pill = screen.getByTestId("video-card-actions").querySelector(`[aria-label^="${name}"]`);
        // The status icon is the second icon, after the captions icon.
        expect(pill?.querySelectorAll("svg")[1]).toHaveClass(color);
    });

    test("copies the video link from the action row", async () => {
        const user = userEvent.setup();
        const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
        renderCard();

        const actions = screen.getByTestId("video-card-actions");
        await user.click(within(actions).getByRole("button", { name: "Copy link to First video" }));

        expect(writeText).toHaveBeenCalledWith("https://youtube.com/watch?v=first");
        expect(await within(actions).findByRole("button", { name: "Link copied" })).toBeInTheDocument();
        writeText.mockRestore();
    });

    test("shows available subtitles as a non-clickable pill", () => {
        renderCard({ video: { ...video, englishSubtitles: true } });

        expect(screen.getByRole("img", { name: "English subtitles available" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Refresh subtitles/ })).not.toBeInTheDocument();
    });

    test("lets the user refresh missing subtitles from the subtitle pill", async () => {
        const user = userEvent.setup();
        const { props } = renderCard();

        // The pill is the only refresh action on the card.
        expect(screen.getAllByRole("button", { name: /Refresh subtitles/ })).toHaveLength(1);
        await user.click(within(screen.getByTestId("video-card-actions"))
            .getByRole("button", { name: "No English subtitles found. Refresh subtitles" }));
        expect(props.onRefresh).toHaveBeenCalledOnce();
    });

    // YouTube may send a translated title, so the user can still check a video that looks foreign.
    test("shows a neutral status for a video that needs no subtitles, with a check anyway", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ video: { ...video, englishSubtitles: false, subtitlesNeeded: false } });

        const actions = screen.getByTestId("video-card-actions");
        const pill = within(actions).getByRole("button", { name: "No subtitles needed. Check subtitles anyway" });
        // The status icon is the second icon, after the captions icon.
        expect(pill.querySelectorAll("svg")[1]).toHaveClass("text-muted-foreground");
        expect(within(actions).queryByRole("button", { name: /No English subtitles found/ })).not.toBeInTheDocument();

        await user.click(pill);
        expect(props.onRefresh).toHaveBeenCalledOnce();
    });

    test("lets the user refresh subtitles that were not checked yet", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ video: { ...video, englishSubtitles: null } });

        await user.click(screen.getByRole("button", { name: "Subtitle status not checked yet. Refresh subtitles" }));
        expect(props.onRefresh).toHaveBeenCalledOnce();
    });

    test("shows the status as a select", () => {
        renderCard({ video: { ...video, status: "watching" } });

        expect(screen.getByLabelText("Change status")).toHaveAttribute("role", "combobox");
    });

    test("shows the current status and marks it as selected in the status menu", async () => {
        const user = userEvent.setup();
        renderCard({ video: { ...video, status: "watching" } });

        const statusSelect = screen.getByLabelText("Change status");
        expect(statusSelect).toHaveTextContent("Watching");

        await user.click(statusSelect);

        expect(await screen.findByRole("group", { name: "Status" })).toBeInTheDocument();
        expect(screen.getByRole("option", { name: "Watching" })).toHaveAttribute("aria-selected", "true");
    });

    test("preselects the artist whose YouTube channel uploaded the video", async ({ worker }) => {
        worker.use(artistsHandler([
            makeArtist({ id: 1, name: "tripleS" }),
            makeArtist({
                id: 2,
                name: "IVE",
                youtubeChannels: [{
                    id: 7, artistId: 2, name: "Example Channel", url: "https://www.youtube.com/@IVEstarship", type: "official", imageFile: null,
                    createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
                }],
            }),
        ]));
        const user = userEvent.setup();
        renderCard({ video: { ...video, artistId: null, artistName: null, members: [], status: "to-watch" } });

        await chooseWatched(user);

        expect(screen.getByRole("combobox", { name: "Artist" })).toHaveValue("IVE");
    });

    test("finds an artist by typing part of the name", async () => {
        const user = userEvent.setup();
        renderCard({ video: { ...video, artistId: null, artistName: null, members: [], status: "to-watch" } });

        await chooseWatched(user);
        const artistInput = screen.getByRole("combobox", { name: "Artist" });
        await user.type(artistInput, "iv");
        expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual(["IVE"]);
        await user.keyboard("{Enter}");

        expect(artistInput).toHaveValue("IVE");
        expect(screen.getByRole("checkbox", { name: "Select all members (2)" })).toBeInTheDocument();
    });

    test("requires an artist, but not a rating or a description, for a watched video", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ video: { ...video, rating: null, status: "to-watch" } });

        await chooseWatched(user);

        const ratingOptions = screen.getAllByRole("radio");
        // Skip, then 1 to 10.
        expect(ratingOptions).toHaveLength(11);
        expect(ratingOptions[0]).toHaveAccessibleName("Skip");
        expect(ratingOptions[10]).toHaveAccessibleName("10");
        // The options are badges like the members and keywords.
        const ratingGroup = screen.getByRole("radiogroup", { name: "Rating" });
        expect(ratingOptions[3]).toHaveAttribute("data-slot", "badge");
        expect(ratingGroup).not.toHaveAttribute("aria-required", "true");
        expect(screen.getByRole("combobox", { name: "Artist" })).toHaveAttribute("aria-required", "true");
        expect(screen.getByRole("textbox", { name: "Description" })).not.toBeRequired();
        expect(props.onSaveDetails).not.toHaveBeenCalled();
    });

    test("selects a rating by clicking anywhere on its card", async () => {
        const user = userEvent.setup();
        renderCard({ video: { ...video, rating: null, status: "to-watch" } });

        await chooseWatched(user);
        // The text, not the small radio circle.
        await user.click(within(screen.getByRole("radiogroup", { name: "Rating" })).getByText("9"));

        expect(screen.getByRole("radio", { name: "9" })).toBeChecked();
    });

    test("saves a watched video without members and rating", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({
            video: { ...video, members: [], rating: null, status: "to-watch" },
        });

        await chooseWatched(user);
        await user.click(screen.getByRole("button", { name: "Save video" }));

        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({ status: "watched", memberIds: [], rating: null }),
            expect.any(Function),
        );
    });

    test("skips the rating instead of giving one", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ video: { ...video, rating: 9, status: "to-watch" } });

        await chooseWatched(user);
        await user.click(screen.getByRole("radio", { name: "Skip" }));
        expect(screen.getByRole("radio", { name: "9" })).not.toBeChecked();
        await user.click(screen.getByRole("button", { name: "Save video" }));

        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({ rating: null, skipped: true }),
            expect.any(Function),
        );
    });

    test("takes the rating away with a second click on it", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ video: { ...video, rating: 9, status: "to-watch" } });

        await chooseWatched(user);
        expect(screen.getByRole("radio", { name: "9" })).toBeChecked();
        await user.click(screen.getByRole("radio", { name: "9" }));
        expect(screen.getByRole("radio", { name: "9" })).not.toBeChecked();
        await user.click(screen.getByRole("button", { name: "Save video" }));

        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({ rating: null }),
            expect.any(Function),
        );
    });

    test("selects and deselects all available members", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({
            video: { ...video, members: [video.members[0]], status: "to-watch" },
        });

        await chooseWatched(user);

        const selectAll = screen.getByRole("checkbox", { name: "1 of 5 selected" });
        expect(selectAll).toHaveAttribute("aria-checked", "mixed");
        // A minus, not a check: a check would look like "all selected".
        expect(selectAll.querySelector("svg")).toHaveClass("lucide-minus");
        // Locked while some are chosen, so a slip cannot replace them.
        expect(selectAll).toHaveAttribute("aria-disabled", "true");

        await user.click(screen.getByRole("button", { name: video.members[0].name }));
        expect(selectAll).toHaveAccessibleName("Select all members (5)");
        await user.click(selectAll);
        expect(selectAll).toHaveAttribute("aria-checked", "true");
        expect(selectAll.querySelector("svg")).toHaveClass("lucide-check");
        await user.click(selectAll);
        expect(selectAll).toHaveAttribute("aria-checked", "false");
        await user.click(selectAll);
        await user.click(screen.getByRole("button", { name: "Save video" }));

        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({ memberIds: [1, 2, 3, 4, 5] }),
            expect.any(Function),
        );
    });

    test("shows only the members of artists added to a collaboration", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ video: { ...video, status: "to-watch" } });

        await chooseWatched(user);
        expect(screen.queryByRole("button", { name: "Gaeul" })).not.toBeInTheDocument();

        await chooseOption(user, "Add artist to the collaboration", "IVE");
        expect(screen.getByRole("checkbox", { name: "Select all members (2)" })).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Gaeul" }));
        await user.click(screen.getByRole("button", { name: "Save video" }));

        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({ isCollaboration: true, memberIds: [1, 10] }),
            expect.any(Function),
        );
    });

    test("removes a collaboration artist together with its selected members", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({
            video: {
                ...video,
                status: "to-watch",
                members: [
                    video.members[0],
                    { id: 10, name: "Gaeul", status: "active", aliases: [], artistName: "IVE" },
                ],
            },
        });

        await chooseWatched(user);
        // The IVE group appears on its own because one of its members is already selected.
        expect(screen.getByRole("button", { name: "Gaeul" })).toBePressed();

        await user.click(screen.getByRole("button", { name: "Remove IVE" }));
        expect(screen.queryByRole("button", { name: "Gaeul" })).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Save video" }));
        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({ memberIds: [1] }),
            expect.any(Function),
        );
    });

    test("hides the collaboration artist picker for a single-artist video", async () => {
        const user = userEvent.setup();
        renderCard({ video: { ...video, isCollaboration: false, status: "to-watch" } });

        await chooseWatched(user);

        expect(screen.queryByLabelText("Add artist to the collaboration")).not.toBeInTheDocument();
        expect(screen.getByRole("checkbox", { name: /of 5 selected|Select all members \(5\)/ })).toBeInTheDocument();
    });

    test("saves editable details and closes after success", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ video: { ...video, rating: null, status: "to-watch" } });

        await chooseWatched(user);
        await user.clear(screen.getByRole("textbox", { name: "Description" }));
        await user.type(screen.getByRole("textbox", { name: "Description" }), "Updated description");
        await user.click(screen.getByRole("radio", { name: "9" }));
        await user.click(screen.getByRole("button", { name: "Save video" }));

        expect(props.onSaveDetails).toHaveBeenCalledWith({
            description: "Updated description",
            publishedAt: "2026-11-30",
            rating: 9,
            skipped: false,
            status: "watched",
            artistId: 1,
            isCollaboration: true,
            memberIds: [1],
            keywords: ["funny"],
        }, expect.any(Function));
    });

    test("shows highlight keywords as locked and only saves the keywords of the video", async () => {
        const user = userEvent.setup();
        const highlight = {
            id: 5,
            videoId: 1,
            description: "Sad moment",
            positionSeconds: 30,
            endSeconds: null,
            rating: null,
            keywords: ["sad"],
            members: [],
            imageFile: null,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        };
        // "sad" was also saved on the video before highlight keywords were added automatically.
        const { props } = renderCard({
            video: { ...video, rating: null, status: "to-watch", keywords: ["funny", "sad"], highlights: [highlight] },
        });

        await chooseWatched(user);
        const sad = screen.getByRole("button", { name: "sad" });
        expect(sad).toBePressed();
        expect(sad).toBeDisabled();
        expect(screen.getByText("Keywords of highlights are added automatically and can only be changed there."))
            .toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "cute" }));
        await user.click(screen.getByRole("radio", { name: "9" }));
        await user.click(screen.getByRole("button", { name: "Save video" }));

        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({ keywords: ["funny", "cute"] }),
            expect.any(Function),
        );
    });

    test("lists the members who are in the most videos first", async () => {
        const user = userEvent.setup();
        renderCard({ video: { ...video, rating: null, status: "to-watch" } });

        await chooseWatched(user);
        const names = screen.getAllByRole("button")
            .map((chip) => chip.textContent ?? "")
            .filter((text) => /^(SooMin|Member \d)/.test(text));
        expect(names.slice(0, 5)).toEqual(["Member 3", "Member 5", "SooMin", "Member 2", "Member 4"]);
    });

    test("asks for the rating before keywords and description, which belong together", async () => {
        const user = userEvent.setup();
        renderCard({ video: { ...video, rating: null, status: "watching" } });

        await chooseWatched(user);
        const dialog = screen.getByRole("dialog");
        const order = [
            within(dialog).getByRole("radiogroup", { name: "Rating" }),
            within(dialog).getByRole("group", { name: "Keywords" }),
            within(dialog).getByRole("textbox", { name: "Description" }),
        ];
        for (let index = 1; index < order.length; index++) {
            // DOCUMENT_POSITION_FOLLOWING: the next field comes after the one before it.
            expect(order[index - 1].compareDocumentPosition(order[index]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        }
    });

    test("starts the description empty, with the YouTube title as the placeholder, and saves it as none", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ video: { ...video, description: null, rating: null, status: "watching" } });

        await chooseWatched(user);
        const description = screen.getByRole("textbox", { name: "Description" });
        expect(description).toHaveValue("");
        // Lists and the video page show the title while there is no description.
        expect(description).toHaveAttribute("placeholder", "First video");

        await user.click(screen.getByRole("button", { name: "Save video" }));

        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({ description: null }),
            expect.any(Function),
        );
    });

    test("keeps a saved description and brings it back after it was cleared", async () => {
        const user = userEvent.setup();
        renderCard({ video: { ...video, description: "My note", rating: null, status: "watching" } });

        await chooseWatched(user);
        const description = screen.getByRole("textbox", { name: "Description" });
        expect(description).toHaveValue("My note");

        // Nothing changed yet, so nothing to restore.
        expect(screen.queryByRole("button", { name: "Restore saved description" })).not.toBeInTheDocument();
        await user.clear(description);
        await user.click(screen.getByRole("button", { name: "Restore saved description" }));

        expect(description).toHaveValue("My note");
        expect(screen.queryByRole("button", { name: "Restore saved description" })).not.toBeInTheDocument();
    });

    test("takes over the title of the video's only highlight as its description", async () => {
        const user = userEvent.setup();
        const highlight = {
            id: 5, videoId: 1, description: "Dance break", positionSeconds: 30, endSeconds: null, rating: null, keywords: [], members: [], imageFile: null,
            createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
        };
        renderCard({ video: { ...video, description: null, rating: null, status: "watching", highlights: [highlight] } });

        await chooseWatched(user);
        await user.click(screen.getByRole("button", { name: "Use highlight title" }));

        expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue("Dance break");
        expect(screen.getByRole("button", { name: "Use highlight title" })).toBeDisabled();
    });

    test("offers no highlight title while the video has several highlights", async () => {
        const user = userEvent.setup();
        const highlight = {
            id: 5, videoId: 1, description: "Dance break", positionSeconds: 30, endSeconds: null, rating: null, keywords: [], members: [], imageFile: null,
            createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
        };
        renderCard({
            video: { ...video, rating: null, status: "watching", highlights: [highlight, { ...highlight, id: 6, positionSeconds: 90 }] },
        });

        await chooseWatched(user);

        expect(screen.queryByRole("button", { name: "Use highlight title" })).not.toBeInTheDocument();
    });

    test("asks for the publication date when YouTube did not provide one", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ video: { ...video, publishedAt: null } });

        await chooseWatched(user);
        expect(screen.getByRole("note")).toHaveTextContent("YouTube did not provide a publication date.");
        expect(within(screen.getByRole("note")).getByRole("link", { name: "Open on YouTube" }))
            .toHaveAttribute("href", video.url);

        await user.click(screen.getByRole("button", { name: "Save video" }));
        expect(props.onSaveDetails).not.toHaveBeenCalled();
        expect(screen.getByRole("alert")).toHaveTextContent("Pick the date the video was published.");
        expect(screen.getByRole("button", { name: "Published on" })).toHaveFocus();

        await pickDate(user, "Published on", "2025-12-01");
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Save video" }));

        expect(props.onSaveDetails).toHaveBeenCalledWith(
            expect.objectContaining({ publishedAt: "2025-12-01" }),
            expect.any(Function),
        );
    });

    test("shows each missing field next to it and moves the focus to the first one", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({
            video: { ...video, publishedAt: null, description: null, artistId: null, artistName: null, members: [], status: "to-watch" },
        });

        await chooseWatched(user);
        await user.click(screen.getByRole("button", { name: "Save video" }));

        expect(props.onSaveDetails).not.toHaveBeenCalled();
        expect(screen.getByText("Pick the date the video was published.")).toBeInTheDocument();
        expect(screen.getByText("Choose an artist.")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Published on" })).toHaveFocus();

        // Fixing a field removes its message right away.
        await pickDate(user, "Published on", "2025-12-01");
        expect(screen.queryByText("Pick the date the video was published.")).not.toBeInTheDocument();
        expect(screen.getByText("Choose an artist.")).toBeInTheDocument();
    });

    test("hides the publication date when YouTube already provided one", async () => {
        const user = userEvent.setup();
        renderCard();

        await chooseWatched(user);

        expect(screen.queryByLabelText("Published on")).not.toBeInTheDocument();
    });

    test("changes to watching immediately without asking for details", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({ video: { ...video, rating: null, status: "to-watch" } });

        await chooseOption(user, "Change status", "Watching");

        expect(props.onSaveDetails).toHaveBeenCalledWith({
            description: video.description,
            publishedAt: video.publishedAt,
            rating: null,
            skipped: false,
            status: "watching",
            artistId: video.artistId,
            isCollaboration: video.isCollaboration,
            memberIds: [1],
            keywords: video.keywords,
        }, expect.any(Function));
    });

    test("shows a clear status when the subtitle check fails", () => {
        renderCard({
            video: {
                ...video,
                englishSubtitles: null,
                subtitleCheckedAt: null,
                subtitleCheckFailed: true,
            },
        });

        expect(screen.getByRole("button", { name: "Subtitle check unavailable. Refresh subtitles" })).toBeEnabled();
    });

    test("shows missing metadata clearly and lets the user refresh it", async () => {
        const user = userEvent.setup();
        const { props } = renderCard({
            video: { ...video, title: null, channelName: null },
        });

        expect(screen.getByText("Channel unavailable")).toBeInTheDocument();
        expect(screen.getByText("Video title unavailable")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Video title unavailable" })).not.toBeInTheDocument();
        expect(screen.getByText(video.url)).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "No English subtitles found. Refresh subtitles" }));
        expect(props.onRefresh).toHaveBeenCalledOnce();
    });

    test("disables refresh and shows the remaining cooldown", () => {
        renderCard({ video: { ...video, refreshRemainingMs: 120_000 } });

        const button = screen.getByRole("button", {
            name: "No English subtitles found. Refresh subtitles, available in 02:00",
        });
        expect(button).toBeDisabled();
        expect(button).toHaveTextContent("02:00");
    });

    test("restarts the countdown when the server refresh duration changes", () => {
        const { rerender, props } = renderCard({ video: { ...video, refreshRemainingMs: 120_000 } });

        expect(screen.getByRole("button", { name: /available in 02:00/ })).toBeDisabled();

        rerender(<VideoCard {...props} video={{ ...video, refreshRemainingMs: 60_000 }} />);

        expect(screen.getByRole("button", { name: /available in 01:00/ })).toBeDisabled();
    });

    test("counts the cooldown from when the data was loaded, not from when the card mounts", () => {
        // Cached data loaded a minute ago, e.g. shown again after switching tabs.
        renderCard({
            fetchedAt: Date.now() - 60_000,
            video: { ...video, refreshRemainingMs: 300_000 },
        });

        expect(screen.getByRole("button", { name: /available in 04:00/ })).toBeDisabled();
    });

    test("enables refresh again when the cooldown already ended while the data was cached", () => {
        renderCard({
            fetchedAt: Date.now() - 600_000,
            video: { ...video, refreshRemainingMs: 300_000 },
        });

        expect(screen.getByRole("button", { name: "No English subtitles found. Refresh subtitles" })).toBeEnabled();
    });

    test("shows a refresh error and progress state", () => {
        renderCard({
            isRefreshing: true,
            refreshError: "Video metadata could not be refreshed. YouTube is unavailable.",
        });

        expect(screen.getByRole("button", { name: "Checking subtitles" })).toBeDisabled();
        expect(screen.getByRole("alert")).toHaveTextContent("Video metadata could not be refreshed. YouTube is unavailable.");
    });

    test("falls back to the available thumbnail when the higher-quality image is missing", () => {
        renderCard();
        const image = screen.getByRole("img", { name: "Thumbnail for First video" });

        fireEvent.error(image);

        expect(image).toHaveAttribute("src", video.thumbnailUrl);
    });

    test("asks for confirmation before deleting", async () => {
        const user = userEvent.setup();
        const { props } = renderCard();

        await user.click(screen.getByRole("button", { name: "Delete video" }));
        const dialog = screen.getByRole("dialog");
        expect(within(dialog).getByText("Delete this video?")).toBeInTheDocument();
        expect(props.onDelete).not.toHaveBeenCalled();

        await user.click(within(dialog).getByRole("button", { name: "Delete video" }));
        expect(props.onDelete).toHaveBeenCalledOnce();
    });

    test("does not make the video title open YouTube", () => {
        renderCard();

        expect(screen.getByText("First video")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "First video" })).not.toBeInTheDocument();
    });

    test("keeps the channel name non-interactive until its channel ID is available", () => {
        renderCard({ video: { ...video, channelId: null } });

        expect(screen.getByText("Example Channel")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Example Channel" })).not.toBeInTheDocument();
    });

    test("confirms before opening the channel on YouTube", async () => {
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

    test("saves a new watch position from the position on the thumbnail", async () => {
        const user = userEvent.setup();
        const onSaveDetails = vi.fn((_details: VideoDetailsInput, onSuccess: () => void) => onSuccess());
        const { props, rerender } = renderCard({
            video: { ...video, status: "watching" },
            onSaveDetails,
        });

        const dialog = await openPositionDialog(user);
        expect(within(dialog).getByText("Enter the point where you stopped watching this video.")).toBeInTheDocument();
        expect(within(dialog).getByTestId("timestamp-duration")).toHaveTextContent("/ 26:33");
        // This dialog only saves; YouTube opens from the play button and the timeline.
        expect(within(dialog).queryByRole("link", { name: "Continue to YouTube" })).not.toBeInTheDocument();
        expect(within(dialog).getByRole("button", { name: "Save position" })).toBeDisabled();

        await typeTimestamp(user, dialog, "2203");
        await user.click(within(dialog).getByRole("button", { name: "Save position" }));
        expect(props.onSaveDetails).toHaveBeenCalledWith({
            description: video.description,
            publishedAt: video.publishedAt,
            rating: video.rating,
            skipped: false,
            status: "watching",
            artistId: video.artistId,
            isCollaboration: video.isCollaboration,
            memberIds: [1],
            keywords: video.keywords,
            positionSeconds: 1323,
        }, expect.any(Function));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

        rerender(<VideoCard {...props} video={{ ...props.video, positionSeconds: 1323 }} />);
        expect(positionButton()).toHaveTextContent("22:03 / 26:33");
        await user.click(screen.getByRole("button", { name: "Play First video" }));
        expect(within(screen.getByRole("dialog")).getByRole("link", { name: "Continue to YouTube" })).toHaveAttribute(
            "href",
            "https://youtube.com/watch?v=first&t=1323",
        );
    });

    describe("resume time from a YouTube link", () => {
        const videoUrl = "https://www.youtube.com/watch?v=hnd_600CsKk";

        async function openResumeDialog(user: ReturnType<typeof userEvent.setup>) {
            renderCard({ video: { ...video, url: videoUrl, status: "watching", positionSeconds: 60 } });
            return openPositionDialog(user);
        }

        async function pasteLink(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement, text: string) {
            await user.click(within(dialog).getByLabelText("YouTube link with time (optional)"));
            await user.paste(text);
        }

        test("takes the time from a link to the same video", async () => {
            const user = userEvent.setup();
            const dialog = await openResumeDialog(user);

            await pasteLink(user, dialog, "https://www.youtube.com/watch?v=hnd_600CsKk&t=926s");

            expect(timestampValue(dialog)).toBe("1526");
            expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
            expect(within(dialog).getByRole("button", { name: "Save position" })).toBeEnabled();
        });

        test("says when the time in the link is already the saved position", async () => {
            const user = userEvent.setup();
            const dialog = await openResumeDialog(user);

            await pasteLink(user, dialog, "https://www.youtube.com/watch?v=hnd_600CsKk&t=60");

            expect(within(dialog).getByRole("note")).toHaveTextContent("This position is already saved.");
            expect(within(dialog).getByRole("button", { name: "Save position" })).toBeDisabled();

            await user.clear(within(dialog).getByLabelText("YouTube link with time (optional)"));
            await user.paste("https://www.youtube.com/watch?v=hnd_600CsKk&t=926s");
            expect(within(dialog).queryByRole("note")).not.toBeInTheDocument();
        });

        test("also accepts short links with a minutes-and-seconds time", async () => {
            const user = userEvent.setup();
            const dialog = await openResumeDialog(user);

            await pasteLink(user, dialog, "https://youtu.be/hnd_600CsKk?t=15m26s");

            expect(timestampValue(dialog)).toBe("1526");
        });

        test("says that the links do not match when the link is for another video", async () => {
            const user = userEvent.setup();
            const dialog = await openResumeDialog(user);

            await pasteLink(user, dialog, "https://www.youtube.com/watch?v=otherVideo1&t=926s");

            expect(within(dialog).getByRole("alert"))
                .toHaveTextContent("The links do not match: this link belongs to a different video.");
            expect(timestampValue(dialog)).toBe("0100");
        });

        test.each([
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

        test("clears the error when the field is emptied and starts empty next time", async () => {
            const user = userEvent.setup();
            const dialog = await openResumeDialog(user);
            const field = within(dialog).getByLabelText("YouTube link with time (optional)");

            await pasteLink(user, dialog, "not a link");
            await user.clear(field);
            expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();

            await pasteLink(user, dialog, "not a link");
            await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
            await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
            const reopened = await openPositionDialog(user);
            expect(within(reopened).getByLabelText("YouTube link with time (optional)")).toHaveValue("");
            expect(within(reopened).queryByRole("alert")).not.toBeInTheDocument();
        });
    });

    // Without a thumbnail there is no play button or timeline, so one dialog both saves and opens YouTube.
    describe("continue to YouTube without a thumbnail", () => {
        // The link opens a new tab. Block that in tests; the click handlers still run.
        function blockNavigation(event: MouseEvent) {
            event.preventDefault();
        }
        beforeEach(() => window.addEventListener("click", blockNavigation, true));
        afterEach(() => window.removeEventListener("click", blockNavigation, true));

        async function openResumeDialog(user: ReturnType<typeof userEvent.setup>) {
            await user.click(screen.getByRole("button", { name: "Continue watching from saved time" }));
            return screen.getByRole("dialog", { name: "Continue watching on YouTube?" });
        }

        test("saves a changed position and closes the dialog once it is saved", async () => {
            const user = userEvent.setup();
            const onSaveDetails = vi.fn((_details: VideoDetailsInput, onSuccess: () => void) => onSuccess());
            renderCard({ video: { ...video, status: "watching", thumbnailUrl: null }, onSaveDetails });

            const dialog = await openResumeDialog(user);
            await typeTimestamp(user, dialog, "2203");
            expect(within(dialog).getByRole("link", { name: "Continue to YouTube" }))
                .toHaveAttribute("href", "https://youtube.com/watch?v=first&t=1323");
            await user.click(within(dialog).getByRole("link", { name: "Continue to YouTube" }));

            expect(onSaveDetails).toHaveBeenCalledWith(
                expect.objectContaining({ positionSeconds: 1323 }),
                expect.any(Function),
            );
            await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        });

        test("keeps the dialog open and shows the error when saving fails", async () => {
            const user = userEvent.setup();
            // Never calls onSuccess, like a failed save.
            const onSaveDetails = vi.fn();
            const { props, rerender } = renderCard({
                video: { ...video, status: "watching", thumbnailUrl: null },
                onSaveDetails,
            });

            const dialog = await openResumeDialog(user);
            await typeTimestamp(user, dialog, "2203");
            await user.click(within(dialog).getByRole("link", { name: "Continue to YouTube" }));
            rerender(<VideoCard {...props} detailsError="The position could not be saved." />);

            expect(onSaveDetails).toHaveBeenCalledOnce();
            expect(within(screen.getByRole("dialog")).getByRole("alert"))
                .toHaveTextContent("The position could not be saved.");
        });

        test("does not save again when the position did not change", async () => {
            const user = userEvent.setup();
            const onSaveDetails = vi.fn();
            renderCard({ video: { ...video, status: "watching", thumbnailUrl: null, positionSeconds: 60 }, onSaveDetails });

            const dialog = await openResumeDialog(user);
            await user.click(within(dialog).getByRole("link", { name: "Continue to YouTube" }));

            expect(onSaveDetails).not.toHaveBeenCalled();
            // The dialog is removed after its closing animation, so wait for it.
            await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        });

        test("requires a valid timestamp before resuming", async () => {
            const user = userEvent.setup();
            renderCard({ video: { ...video, status: "watching", thumbnailUrl: null } });

            const dialog = await openResumeDialog(user);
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
    });

    test("corrects a typed timestamp later than the video duration", async () => {
        const user = userEvent.setup();
        renderCard({ video: { ...video, status: "watching" } });

        const dialog = await openPositionDialog(user);
        await typeTimestamp(user, dialog, "2634");

        expect(timestampValue(dialog)).toBe("2633");
        expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
    });

    test("corrects a pasted timestamp later than the video duration", async () => {
        const user = userEvent.setup();
        renderCard({ video: { ...video, status: "watching" } });

        const dialog = await openPositionDialog(user);
        pasteTimestamp(dialog, "26:34");

        expect(timestampValue(dialog)).toBe("2633");
        expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
    });

    test("does not accept a saved position later than the video duration", async () => {
        const user = userEvent.setup();
        // E.g. the duration was wrong when the position was saved.
        renderCard({ video: { ...video, status: "watching", positionSeconds: 26 * 60 + 40 } });

        const dialog = await openPositionDialog(user);

        expect(within(dialog).getByRole("alert")).toHaveTextContent("The timestamp must not be later than 26:33.");
        expect(within(dialog).getByRole("button", { name: "Save position" })).toBeDisabled();
    });

    test("adds hour digits for videos of an hour or longer", async () => {
        const user = userEvent.setup();
        renderCard({ video: { ...video, status: "watching", durationSeconds: 3725, positionSeconds: 60 } });

        const dialog = await openPositionDialog(user);

        expect(timestampValue(dialog)).toBe("00100");
        expect(within(dialog).getByTestId("timestamp-duration")).toHaveTextContent("/ 1:02:05");
    });

    test("focuses the first digit that can still move the time forward", async () => {
        const user = userEvent.setup();
        // 16:27 of 19:52: the "1" could only go back to 06:27, so the "6" is focused.
        renderCard({ video: { ...video, status: "watching", durationSeconds: 19 * 60 + 52, positionSeconds: 16 * 60 + 27 } });

        const dialog = await openPositionDialog(user);

        await waitFor(() => expect(timestampBoxes(dialog)[1]).toHaveFocus());
        await user.keyboard("8");
        expect(timestampValue(dialog)).toBe("1827");
    });

    test("leaves the timestamp boxes once the last digit is typed", async () => {
        const user = userEvent.setup();
        renderCard({ video: { ...video, status: "watching" } });

        const dialog = await openPositionDialog(user);
        await typeTimestamp(user, dialog, "2203");

        expect(dialog).toBeInTheDocument();
        for (const box of timestampBoxes(dialog)) {
            expect(box).not.toHaveFocus();
        }
    });

    test("refreshes duration for a watching video when it is missing", async () => {
        const onRefresh = vi.fn();
        renderCard({
            video: { ...video, status: "watching", durationSeconds: null },
            onRefresh,
        });

        await waitFor(() => expect(onRefresh).toHaveBeenCalledOnce());
    });

    test("does not show the watch position unless the video is being watched", () => {
        renderCard();

        expect(screen.queryByRole("button", { name: /Change saved watch position/ })).not.toBeInTheDocument();
        expect(screen.queryByRole("progressbar", { name: "Watch progress" })).not.toBeInTheDocument();
    });

    test("shows status, copy link, subtitle status, and watch position on the thumbnail", () => {
        renderCard({ video: { ...video, status: "watching", englishSubtitles: true } });
        const thumbnail = screen.getByTestId("video-card-thumbnail");
        const actions = screen.getByTestId("video-card-actions");

        expect(thumbnail).toContainElement(actions);
        expect(within(actions).getByRole("combobox", { name: "Change status" })).toBeInTheDocument();
        expect(within(actions).getByRole("button", { name: "Copy link to First video" })).toBeInTheDocument();
        expect(within(actions).getByRole("img", { name: "English subtitles available" })).toBeInTheDocument();
        expect(within(thumbnail).getByRole("button", { name: /Change saved watch position/ })).toHaveTextContent("00:00 / 26:33");
        expect(screen.queryByText("Change status")).not.toBeInTheDocument();
    });

    test("gives the controls on the thumbnail the dark player look", () => {
        renderCard({ video: { ...video, status: "watching", englishSubtitles: false } });
        const actions = screen.getByTestId("video-card-actions");

        const controls = [
            within(actions).getByRole("combobox", { name: "Change status" }),
            within(actions).getByRole("button", { name: /Change saved watch position/ }),
            within(actions).getByRole("button", { name: "Copy link to First video" }),
            within(actions).getByRole("button", { name: "No English subtitles found. Refresh subtitles" }),
            // The combined button for phones.
            within(actions).getByRole("button", { name: "No English subtitles found" }),
        ];
        for (const control of controls) {
            expect(control).toHaveClass("dark:bg-player-control");
        }
    });

    test("keeps the plain look and the separate buttons when there is no thumbnail", () => {
        renderCard({ video: { ...video, thumbnailUrl: null } });
        const actions = screen.getByTestId("video-card-actions");

        // The row below the title has room to wrap, so it needs no combined button.
        expect(within(actions).queryByRole("button", { name: "No English subtitles found" })).not.toBeInTheDocument();

        expect(within(actions).getByRole("button", { name: "Copy link to First video" }))
            .not.toHaveClass("dark:bg-player-control");
    });

    test("names the saved position on the thumbnail for screen readers", () => {
        renderCard({ video: { ...video, status: "watching", positionSeconds: 60 } });

        expect(screen.getByRole("button", { name: "Change saved watch position (01:00 / 26:33)" })).toBeInTheDocument();
        // That button replaces the one of the card row without a thumbnail.
        expect(screen.queryByRole("button", { name: "Continue watching from saved time" })).not.toBeInTheDocument();
    });

    test("keeps the actions in a row and resumes from there when there is no thumbnail", async () => {
        const user = userEvent.setup();
        renderCard({ video: { ...video, status: "watching", thumbnailUrl: null, positionSeconds: 60 } });
        const actions = screen.getByTestId("video-card-actions");

        expect(within(actions).getByRole("combobox", { name: "Change status" })).toBeInTheDocument();
        expect(within(actions).getByRole("button", { name: "Copy link to First video" })).toBeInTheDocument();
        await user.click(within(actions).getByRole("button", { name: "Continue watching from saved time" }));
        expect(screen.getByRole("dialog", { name: "Continue watching on YouTube?" })).toBeInTheDocument();
    });

    test("shows the watch progress as a bar on the thumbnail", () => {
        renderCard({ video: { ...video, status: "watching", positionSeconds: 796 } });

        // 796 of 1593 seconds watched ≈ 50%.
        const progress = screen.getByRole("progressbar", { name: "Watch progress" });
        expect(Number(progress.getAttribute("aria-valuenow"))).toBeCloseTo(49.97, 1);
    });

    test("caps the watch progress at 100% when the position is past the end", () => {
        renderCard({ video: { ...video, status: "watching", positionSeconds: 5000 } });

        expect(screen.getByRole("progressbar", { name: "Watch progress" })).toHaveAttribute("aria-valuenow", "100");
    });

    test("hides the watch progress bar while the duration is unknown", () => {
        renderCard({ video: { ...video, status: "watching", durationSeconds: null, positionSeconds: 60 } });

        expect(screen.queryByRole("progressbar", { name: "Watch progress" })).not.toBeInTheDocument();
        expect(positionButton()).toHaveTextContent("01:00");
    });

    test("omits the thumbnail when no thumbnail URL is available", () => {
        renderCard({ video: { ...video, thumbnailUrl: null } });

        expect(screen.queryByRole("img", { name: /thumbnail/i })).not.toBeInTheDocument();
    });

    // Hit testing, hover, and colors of the timeline need the real styles: video-card.layout.test.tsx.
    test("puts the timeline above the controls", () => {
        renderCard({ video: { ...video, status: "watching", positionSeconds: 60 } });
        const actions = screen.getByTestId("video-card-actions");
        const timeline = within(actions).getByRole("progressbar", { name: "Watch progress" });

        expect(timeline.compareDocumentPosition(within(actions).getByLabelText("Change status")))
            .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    describe("play button", () => {
        test("only shows the play button for videos that are being watched", () => {
            renderCard({ video: { ...video, status: "to-watch" } });

            expect(screen.queryByRole("button", { name: "Play First video" })).not.toBeInTheDocument();
        });

        test("only asks to continue on YouTube at the saved position", async () => {
            const user = userEvent.setup();
            renderCard({ video: { ...video, status: "watching", positionSeconds: 60 } });

            await user.click(screen.getByRole("button", { name: "Play First video" }));

            const dialog = screen.getByRole("dialog", { name: "Continue watching on YouTube?" });
            expect(within(dialog).getByText(
                "You are about to leave Mediamanager and continue this video at 01:00 on YouTube.",
            )).toBeInTheDocument();
            expect(within(dialog).getByRole("link", { name: "Continue to YouTube" }))
                .toHaveAttribute("href", "https://youtube.com/watch?v=first&t=60");
            expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeInTheDocument();
            // Saving the position moved to the position button on the thumbnail.
            expect(within(dialog).queryByRole("group", { name: "Resume time" })).not.toBeInTheDocument();
            expect(within(dialog).queryByRole("button", { name: "Save position" })).not.toBeInTheDocument();
            expect(within(dialog).queryByLabelText("YouTube link with time (optional)")).not.toBeInTheDocument();
        });
    });

    // Hover, the time bubble, and clicks at a point need the real styles: video-card.layout.test.tsx.
    describe("timeline", () => {
        test("picks a time with the arrow keys and asks to watch from there", async () => {
            const user = userEvent.setup();
            renderCard({ video: { ...video, status: "watching", positionSeconds: 60 } });
            const timeline = screen.getByRole("slider", { name: "Watch from" });
            expect(timeline).toHaveAttribute("aria-valuetext", "01:00");

            timeline.focus();
            await user.keyboard("{ArrowRight}{ArrowRight}");
            expect(timeline).toHaveAttribute("aria-valuetext", "01:10");
            await user.keyboard("{Enter}");

            const dialog = screen.getByRole("dialog", { name: "Watch on YouTube?" });
            expect(within(dialog).getByText(
                "You are about to leave Mediamanager and open this video at 01:10 on YouTube.",
            )).toBeInTheDocument();
            expect(within(dialog).getByRole("link", { name: "Continue to YouTube" }))
                .toHaveAttribute("href", "https://youtube.com/watch?v=first&t=70");
            expect(within(dialog).queryByRole("button", { name: "Save position" })).not.toBeInTheDocument();
        });

        test("does not go past the start or the end of the video", async () => {
            const user = userEvent.setup();
            renderCard({ video: { ...video, status: "watching", positionSeconds: 2 } });
            const timeline = screen.getByRole("slider", { name: "Watch from" });

            timeline.focus();
            await user.keyboard("{ArrowLeft}");
            expect(timeline).toHaveAttribute("aria-valuetext", "00:00");
            await user.keyboard("{End}{ArrowRight}");
            expect(timeline).toHaveAttribute("aria-valuetext", "26:33");
        });

        test("does not save the position when watching from the timeline", async () => {
            const user = userEvent.setup();
            const onSaveDetails = vi.fn();
            renderCard({ video: { ...video, status: "watching", positionSeconds: 60 }, onSaveDetails });

            screen.getByRole("slider", { name: "Watch from" }).focus();
            await user.keyboard("{ArrowRight}{Enter}");
            await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));

            expect(onSaveDetails).not.toHaveBeenCalled();
        });
    });

});
