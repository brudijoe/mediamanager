import { act, screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { describe, expect, vi } from "vitest";
import { makeKeyword, testKeywords } from "@/testing/keyword-fixtures";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import type { VideoDto, VideoHighlightDto } from "@/types/types";
import { VideoHighlightDialog } from "./video-highlight-dialog";

const soomin = { id: 1, name: "SooMin", status: "active" as const, aliases: [], artistName: "tripleS" };
const nakyoung = { id: 2, name: "NaKyoung", status: "active" as const, aliases: [], artistName: "tripleS" };

const video: VideoDto = {
    id: 7,
    url: "https://youtube.com/watch?v=first",
    thumbnailUrl: null,
    refreshRemainingMs: 0,
    title: "First video",
    description: "A funny clip",
    channelName: "Example Channel",
    channelId: null,
    publishedAt: "2026-11-30",
    englishSubtitles: true,
    subtitleCheckedAt: null,
    subtitleCheckFailed: false,
    subtitlesNeeded: true,
    positionSeconds: null,
    durationSeconds: 1593,
    rating: 8,
    skipped: false,
    status: "watched",
    artistId: 1,
    artistName: "tripleS",
    artists: [],
    artistChannelId: null,
    entertainmentChannelId: null,
    isCollaboration: false,
    keywords: [],
    members: [soomin, nakyoung],
    highlights: [],
    framesBlocked: false,
    isSeen: true,
    watchedAt: null,
    lastWatchedAt: null,
    rewatches: [],
    groupVideoIds: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

const highlight: VideoHighlightDto = {
    id: 3,
    videoId: 7,
    description: "Funny face",
    positionSeconds: 325,
    endSeconds: null,
    rating: null,
    keywords: ["funny"],
    members: [soomin],
    imageFile: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

/** The field "Start" or "End". */
function timeField(dialog: HTMLElement, name: string) {
    return within(dialog).getByRole<HTMLInputElement>("textbox", { name });
}

function renderDialog(worker: SetupWorker, props: Partial<Parameters<typeof VideoHighlightDialog>[0]> = {}) {
    worker.use(...createKeywordBackend(testKeywords).handlers);
    const onSave = vi.fn();
    const { user } = renderWithQueryClient(<VideoHighlightDialog video={video} isPending={false} onSave={onSave} {...props} />);

    // Opens the dialog and waits for the keywords, which the dialog loads itself.
    async function openDialog(buttonName: string) {
        await user.click(screen.getByRole("button", { name: buttonName }));
        const dialog = screen.getByRole("dialog");
        await within(dialog).findByRole("button", { name: "cute" });
        return dialog;
    }

    /** Replaces the time in "Start" or "End"; it is applied when the user leaves the field. */
    async function typeTime(dialog: HTMLElement, name: string, time: string) {
        await user.clear(timeField(dialog, name));
        await user.type(timeField(dialog, name), time);
    }

    return { onSave, user, openDialog, typeTime };
}

describe("VideoHighlightDialog", () => {
    test("adds a highlight with description, start, members and keywords", async ({ worker }) => {
        const { onSave, user, openDialog, typeTime } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await user.type(within(dialog).getByLabelText("Description"), "  Dance break  ");
        await typeTime(dialog, "Start", "0525");
        await user.click(within(dialog).getByRole("button", { name: "NaKyoung" }));
        await user.click(within(dialog).getByRole("button", { name: "cute" }));
        await user.click(within(dialog).getByRole("button", { name: "Add highlight" }));

        expect(onSave).toHaveBeenCalledWith(7, undefined, {
            description: "Dance break",
            positionSeconds: 325,
            endSeconds: null,
            rating: null,
            memberIds: [2],
            keywords: ["cute"],
        }, expect.any(Function));

        // The dialog only closes once the parent reports success.
        expect(screen.getByRole("dialog")).toBeInTheDocument();
        const onSuccess = onSave.mock.calls[0][3] as () => void;
        act(() => onSuccess());
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    test("prefills an existing highlight and saves it under its ID", async ({ worker }) => {
        const { onSave, user, openDialog } = renderDialog(worker, { highlight });

        const dialog = await openDialog("Edit highlight Funny face");
        expect(within(dialog).getByLabelText("Description")).toHaveValue("Funny face");
        expect(within(dialog).getByRole("group", { name: "Duration" })).toHaveTextContent("05:25");
        expect(within(dialog).getByRole("button", { name: "SooMin" })).toBePressed();
        expect(within(dialog).getByRole("button", { name: "funny" })).toBePressed();

        await user.click(within(dialog).getByRole("button", { name: "SooMin" }));
        await user.click(within(dialog).getByRole("button", { name: "Save highlight" }));

        expect(onSave).toHaveBeenCalledWith(7, 3, {
            description: "Funny face",
            positionSeconds: 325,
            endSeconds: null,
            rating: null,
            memberIds: [],
            keywords: ["funny"],
        }, expect.any(Function));
    });

    test("drops unsaved changes when the dialog is cancelled and opened again", async ({ worker }) => {
        const { user, openDialog } = renderDialog(worker, { highlight });

        const dialog = await openDialog("Edit highlight Funny face");
        await user.clear(within(dialog).getByLabelText("Description"));
        await user.type(within(dialog).getByLabelText("Description"), "Changed");
        await user.click(within(dialog).getByRole("button", { name: "SooMin" }));
        await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

        const reopened = await openDialog("Edit highlight Funny face");
        expect(within(reopened).getByLabelText("Description")).toHaveValue("Funny face");
        expect(within(reopened).getByRole("button", { name: "SooMin" })).toBePressed();
    });

    test("offers moments and no members for an Entertainment video without an artist", async ({ worker }) => {
        const { user } = renderDialog(worker, {
            video: { ...video, artistId: null, artistName: null, members: [], entertainmentChannelId: 3 },
        });
        worker.use(...createKeywordBackend([
            makeKeyword({ id: 1, name: "cute" }),
            makeKeyword({ id: 2, name: "fun fact", groups: ["entertainment-highlights"] }),
            makeKeyword({ id: 3, name: "movies", groups: ["topics"] }),
        ]).handlers);

        await user.click(screen.getByRole("button", { name: "Add highlight to First video" }));
        const moments = within(await screen.findByRole("group", { name: "Moments" }));
        expect(await moments.findByRole("button", { name: "fun fact" })).toBeInTheDocument();
        expect(moments.getAllByRole("button")).toHaveLength(1);
        expect(screen.queryByRole("group", { name: "Members" })).not.toBeInTheDocument();
    });

    test("starts empty when the next highlight is added", async ({ worker }) => {
        const { onSave, user, openDialog, typeTime } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await user.type(within(dialog).getByLabelText("Description"), "Dance break");
        await typeTime(dialog, "Start", "0525");
        await user.click(within(dialog).getByRole("button", { name: "Add highlight" }));
        act(() => (onSave.mock.calls[0][3] as () => void)());
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

        const next = await openDialog("Add highlight to First video");
        expect(within(next).getByLabelText("Description")).toHaveValue("");
        expect(timeField(next, "Start")).toHaveValue("");
    });

    test("rates a highlight from 6 to 10 without a skip", async ({ worker }) => {
        const { onSave, user, openDialog } = renderDialog(worker, { highlight: { ...highlight, rating: 7 } });

        const dialog = await openDialog("Edit highlight Funny face");
        const rating = within(dialog).getByRole("radiogroup", { name: "Rating" });
        expect(within(rating).getByRole("radio", { name: "7" })).toBeChecked();
        expect(within(rating).getAllByRole("radio").map((option) => option.textContent)).toEqual(["6", "7", "8", "9", "10"]);
        expect(within(rating).queryByRole("radio", { name: "Skip" })).not.toBeInTheDocument();

        await user.click(within(rating).getByRole("radio", { name: "9" }));
        await user.click(within(dialog).getByRole("button", { name: "Save highlight" }));

        expect(onSave).toHaveBeenLastCalledWith(7, 3, expect.objectContaining({ rating: 9 }), expect.any(Function));
    });

    test("takes the rating away with a second click", async ({ worker }) => {
        const { onSave, user, openDialog } = renderDialog(worker, { highlight: { ...highlight, rating: 7 } });

        const dialog = await openDialog("Edit highlight Funny face");
        await user.click(within(dialog).getByRole("radio", { name: "7" }));
        await user.click(within(dialog).getByRole("button", { name: "Save highlight" }));

        expect(onSave).toHaveBeenLastCalledWith(7, 3, expect.objectContaining({ rating: null }), expect.any(Function));
    });

    test("brings back the saved description of a highlight after it was cleared", async ({ worker }) => {
        const { user, openDialog } = renderDialog(worker, { highlight });

        const dialog = await openDialog("Edit highlight Funny face");
        const description = within(dialog).getByLabelText("Description");
        // Nothing changed yet, so nothing to restore.
        expect(within(dialog).queryByRole("button", { name: "Undo description changes" })).not.toBeInTheDocument();

        await user.clear(description);
        await user.click(within(dialog).getByRole("button", { name: "Undo description changes" }));

        expect(description).toHaveValue("Funny face");
        expect(within(dialog).queryByRole("button", { name: "Undo description changes" })).not.toBeInTheDocument();
    });

    test("offers nothing to restore for a new highlight", async ({ worker }) => {
        const { user, openDialog } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await user.type(within(dialog).getByLabelText("Description"), "Dance break");

        expect(within(dialog).queryByRole("button", { name: "Undo description changes" })).not.toBeInTheDocument();
    });

    test("adds a scene from start to end, named after its members and keywords", async ({ worker }) => {
        const { onSave, user, openDialog, typeTime } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await typeTime(dialog, "Start", "0925");
        await typeTime(dialog, "End", "0950");
        await user.click(within(dialog).getByRole("button", { name: "SooMin" }));
        await user.click(within(dialog).getByRole("button", { name: "NaKyoung" }));
        await user.click(within(dialog).getByRole("button", { name: "funny" }));
        await user.click(within(dialog).getByRole("button", { name: "Add highlight" }));

        expect(onSave).toHaveBeenCalledWith(7, undefined, {
            description: "SooMin, NaKyoung · funny",
            positionSeconds: 565,
            endSeconds: 590,
            rating: null,
            memberIds: [1, 2],
            keywords: ["funny"],
        }, expect.any(Function));
    });

    test("saves no description when the user clears it, and shows the name it gets instead", async ({ worker }) => {
        const { onSave, user, openDialog, typeTime } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await typeTime(dialog, "Start", "0925");
        await user.click(within(dialog).getByRole("button", { name: "SooMin" }));
        await user.clear(within(dialog).getByLabelText("Description"));

        expect(within(dialog).getByLabelText("Description")).toHaveAttribute("placeholder", "SooMin");
        await user.click(within(dialog).getByRole("button", { name: "Add highlight" }));
        expect(onSave).toHaveBeenCalledWith(7, undefined, expect.objectContaining({ description: null }), expect.any(Function));
    });

    test("fills the description with the chosen members and keywords, and keeps it as a placeholder", async ({ worker }) => {
        const { user, openDialog } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        const description = within(dialog).getByLabelText("Description");
        await user.click(within(dialog).getByRole("button", { name: "SooMin" }));
        expect(description).toHaveValue("SooMin");
        await user.click(within(dialog).getByRole("button", { name: "funny" }));

        expect(description).toHaveValue("SooMin · funny");
        expect(description).toHaveAttribute("placeholder", "SooMin · funny");
    });

    test("fills an emptied description with its placeholder on a click", async ({ worker }) => {
        const { user, openDialog } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        const description = within(dialog).getByLabelText("Description");
        await user.click(within(dialog).getByRole("button", { name: "SooMin" }));
        await user.clear(description);
        await user.click(within(dialog).getByRole("button", { name: "Fill in suggested description" }));

        expect(description).toHaveValue("SooMin");
    });

    test("keeps a description the user typed when members or keywords change", async ({ worker }) => {
        const { user, openDialog } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        const description = within(dialog).getByLabelText("Description");
        await user.type(description, "Snack fight");
        await user.click(within(dialog).getByRole("button", { name: "SooMin" }));

        expect(description).toHaveValue("Snack fight");
    });

    test("asks for the time first, then members, keywords and description, like the video details", async ({ worker }) => {
        const { openDialog } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        const order = [
            within(dialog).getByRole("textbox", { name: "Start" }),
            within(dialog).getByRole("group", { name: "Members" }),
            within(dialog).getByRole("group", { name: "Keywords" }),
            within(dialog).getByLabelText("Description"),
        ];
        for (let index = 1; index < order.length; index++) {
            // DOCUMENT_POSITION_FOLLOWING: the next field comes after the one before it.
            expect(order[index - 1].compareDocumentPosition(order[index]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        }
    });

    test("shows the duration of a saved highlight and keeps it, because only the extension changes it", async ({ worker }) => {
        // The end is after the video's length, e.g. saved before YouTube gave the right one:
        // it cannot be fixed here, so it must not block saving either.
        const { onSave, user, openDialog } = renderDialog(worker, { highlight: { ...highlight, endSeconds: 1800 } });

        const dialog = await openDialog("Edit highlight Funny face");
        const duration = within(dialog).getByRole("group", { name: "Duration" });
        expect(duration).toHaveTextContent("05:25–30:00");
        expect(within(duration).getByRole("note")).toHaveTextContent("only be changed in the extension");
        expect(within(duration).queryByRole("textbox")).not.toBeInTheDocument();
        await user.click(within(dialog).getByRole("button", { name: "Save highlight" }));

        expect(onSave).toHaveBeenCalledWith(7, 3, expect.objectContaining({ positionSeconds: 325, endSeconds: 1800 }), expect.any(Function));
    });

    test("moves the time of a new highlight by a second with the buttons, also in a video of an hour or more", async ({ worker }) => {
        const { onSave, user, openDialog, typeTime } = renderDialog(worker, { video: { ...video, durationSeconds: 7300 } });

        const dialog = await openDialog("Add highlight to First video");
        await typeTime(dialog, "Start", "1:00:00");
        await typeTime(dialog, "End", "1:00:10");
        await user.click(within(dialog).getByRole("button", { name: "Start one second earlier" }));
        await user.click(within(dialog).getByRole("button", { name: "End one second later" }));
        expect(timeField(dialog, "Start")).toHaveValue("59:59");
        await user.click(within(dialog).getByRole("button", { name: "Add highlight" }));

        expect(onSave).toHaveBeenCalledWith(7, undefined, expect.objectContaining({ positionSeconds: 3599, endSeconds: 3611 }), expect.any(Function));
    });

    test("keeps a typed time within the video's length", async ({ worker }) => {
        const { user, openDialog, typeTime } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        // The video is 26:33 long, so 29:59 becomes its end.
        await typeTime(dialog, "End", "2959");
        await user.tab();

        expect(timeField(dialog, "End")).toHaveValue("26:33");
    });

    test("asks for a missing start when saving, and saves once it is there", async ({ worker }) => {
        const { onSave, user, openDialog, typeTime } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await typeTime(dialog, "End", "0950");
        expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
        await user.click(within(dialog).getByRole("button", { name: "Add highlight" }));

        expect(within(dialog).getByRole("alert")).toHaveTextContent("Enter the start of the scene.");
        expect(timeField(dialog, "Start")).toHaveFocus();
        expect(onSave).not.toHaveBeenCalled();

        await typeTime(dialog, "Start", "0925");
        await user.click(within(dialog).getByRole("button", { name: "Add highlight" }));
        expect(onSave).toHaveBeenCalledWith(7, undefined, expect.objectContaining({ positionSeconds: 565, endSeconds: 590 }), expect.any(Function));
    });

    test("does not save the old time when the typed one is no time", async ({ worker }) => {
        const { onSave, user, openDialog, typeTime } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await typeTime(dialog, "Start", "9:25");
        await typeTime(dialog, "Start", "9:75");
        await user.click(within(dialog).getByRole("button", { name: "Add highlight" }));

        expect(within(dialog).getByRole("alert")).toHaveTextContent("Enter a time like 09:25.");
        expect(timeField(dialog, "Start")).toHaveAttribute("aria-invalid", "true");
        expect(onSave).not.toHaveBeenCalled();
    });

    test("applies a time with Enter without saving the dialog", async ({ worker }) => {
        const { onSave, openDialog, typeTime } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await typeTime(dialog, "Start", "550{Enter}");

        expect(timeField(dialog, "Start")).toHaveValue("05:50");
        expect(onSave).not.toHaveBeenCalled();
    });

    test("removes the end when the user empties it", async ({ worker }) => {
        const { onSave, user, openDialog, typeTime } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await typeTime(dialog, "Start", "0925");
        await typeTime(dialog, "End", "0950");
        await user.tab();
        await user.clear(timeField(dialog, "End"));
        await user.click(within(dialog).getByRole("button", { name: "Add highlight" }));

        expect(onSave).toHaveBeenCalledWith(7, undefined, expect.objectContaining({ positionSeconds: 565, endSeconds: null }), expect.any(Function));
    });

    test("explains why an end cannot be saved", async ({ worker }) => {
        const { onSave, user, openDialog, typeTime } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await typeTime(dialog, "Start", "0925");
        await typeTime(dialog, "End", "0925");
        await user.click(within(dialog).getByRole("button", { name: "Add highlight" }));

        expect(within(dialog).getByRole("alert")).toHaveTextContent("The end must be after the start.");
        expect(timeField(dialog, "End")).toHaveAttribute("aria-invalid", "true");
        expect(onSave).not.toHaveBeenCalled();
    });

    test("shows the save error from the server and the pending state", async ({ worker }) => {
        const { openDialog } = renderDialog(worker, { highlight, isPending: true, error: "Could not save this highlight" });

        const dialog = await openDialog("Edit highlight Funny face");

        expect(within(dialog).getByRole("alert")).toHaveTextContent("Could not save this highlight");
        expect(within(dialog).getByRole("button", { name: "Saving…" })).toBeDisabled();
    });
});
