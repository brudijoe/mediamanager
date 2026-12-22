import { act, screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { describe, expect, vi } from "vitest";
import { testKeywords } from "@/testing/keyword-fixtures";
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
    isCollaboration: false,
    keywords: [],
    members: [soomin, nakyoung],
    highlights: [],
    framesBlocked: false,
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

/** The digit boxes of "Start" or "End". */
function timeBoxes(dialog: HTMLElement, name: string) {
    return within(within(dialog).getByRole("group", { name })).getAllByRole<HTMLInputElement>("textbox");
}

/** The time shown in the boxes, e.g. "0525"; empty boxes add nothing. */
function shownTime(dialog: HTMLElement, name: string) {
    return timeBoxes(dialog, name).map((box) => box.value).join("");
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

    /** Types digits like "0925" into the boxes of "Start" or "End", from the first box on. */
    async function typeTime(dialog: HTMLElement, name: string, digits: string) {
        await user.click(timeBoxes(dialog, name)[0]);
        await user.keyboard(digits);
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
        expect(shownTime(dialog, "Start")).toBe("0525");
        expect(shownTime(dialog, "End")).toBe("");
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
        expect(shownTime(next, "Start")).toBe("");
    });

    test("rates a highlight from 1 to 10 without a skip", async ({ worker }) => {
        const { onSave, user, openDialog } = renderDialog(worker, { highlight: { ...highlight, rating: 7 } });

        const dialog = await openDialog("Edit highlight Funny face");
        const rating = within(dialog).getByRole("radiogroup", { name: "Rating" });
        expect(within(rating).getByRole("radio", { name: "7" })).toBeChecked();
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
        expect(within(dialog).queryByRole("button", { name: "Restore saved description" })).not.toBeInTheDocument();

        await user.clear(description);
        await user.click(within(dialog).getByRole("button", { name: "Restore saved description" }));

        expect(description).toHaveValue("Funny face");
        expect(within(dialog).queryByRole("button", { name: "Restore saved description" })).not.toBeInTheDocument();
    });

    test("offers nothing to restore for a new highlight", async ({ worker }) => {
        const { user, openDialog } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await user.type(within(dialog).getByLabelText("Description"), "Dance break");

        expect(within(dialog).queryByRole("button", { name: "Restore saved description" })).not.toBeInTheDocument();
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
            within(dialog).getByRole("group", { name: "Start" }),
            within(dialog).getByRole("group", { name: "Members" }),
            within(dialog).getByRole("group", { name: "Keywords" }),
            within(dialog).getByLabelText("Description"),
        ];
        for (let index = 1; index < order.length; index++) {
            // DOCUMENT_POSITION_FOLLOWING: the next field comes after the one before it.
            expect(order[index - 1].compareDocumentPosition(order[index]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        }
    });

    test("prefills the end of a saved scene", async ({ worker }) => {
        const { openDialog } = renderDialog(worker, { highlight: { ...highlight, description: null, endSeconds: 350 } });

        const dialog = await openDialog("Edit highlight SooMin · funny");

        expect(shownTime(dialog, "End")).toBe("0550");
        expect(within(dialog).getByLabelText("Description")).toHaveValue("");
    });

    test("shows the hour boxes only for a video of an hour or more", async ({ worker }) => {
        const { openDialog } = renderDialog(worker, { video: { ...video, durationSeconds: 3700 } });

        const dialog = await openDialog("Add highlight to First video");

        expect(within(dialog).getByRole("group", { name: "Start" })).toContainElement(
            within(dialog).getAllByRole("textbox", { name: "Hours, digit 1" })[0],
        );
        expect(timeBoxes(dialog, "Start")).toHaveLength(5);
    });

    test("keeps a typed time within the video's length", async ({ worker }) => {
        const { openDialog, typeTime } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        // The video is 26:33 long, so 29:59 becomes its end.
        await typeTime(dialog, "End", "2959");

        expect(shownTime(dialog, "End")).toBe("2633");
    });

    test("blocks saving while the start is empty", async ({ worker }) => {
        const { openDialog, typeTime } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await typeTime(dialog, "End", "0950");

        expect(within(dialog).getByRole("button", { name: "Add highlight" })).toBeDisabled();
    });

    test("blocks saving while the end is only half typed", async ({ worker }) => {
        const { onSave, user, openDialog, typeTime } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await typeTime(dialog, "Start", "0925");
        await typeTime(dialog, "End", "09");

        expect(within(dialog).getByRole("button", { name: "Add highlight" })).toBeDisabled();

        await user.keyboard("50");
        await user.click(within(dialog).getByRole("button", { name: "Add highlight" }));
        expect(onSave).toHaveBeenCalledWith(7, undefined, expect.objectContaining({ endSeconds: 590 }), expect.any(Function));
    });

    test("explains why an end cannot be saved", async ({ worker }) => {
        const { onSave, openDialog, typeTime } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await typeTime(dialog, "Start", "0925");
        await typeTime(dialog, "End", "0925");

        expect(within(dialog).getByRole("alert")).toHaveTextContent("The end must be after the start.");
        expect(timeBoxes(dialog, "End")[0]).toHaveAttribute("aria-invalid", "true");
        expect(within(dialog).getByRole("button", { name: "Add highlight" })).toBeDisabled();
        expect(onSave).not.toHaveBeenCalled();
    });

    test("explains an end saved after the video's length", async ({ worker }) => {
        // E.g. saved before YouTube gave the right length.
        const { openDialog } = renderDialog(worker, { highlight: { ...highlight, endSeconds: 1800 } });

        const dialog = await openDialog("Edit highlight Funny face");

        expect(within(dialog).getByRole("alert")).toHaveTextContent("The video is only 26:33 long.");
        expect(within(dialog).getByRole("button", { name: "Save highlight" })).toBeDisabled();
    });

    test("shows the save error from the server and the pending state", async ({ worker }) => {
        const { openDialog } = renderDialog(worker, { highlight, isPending: true, error: "Could not save this highlight" });

        const dialog = await openDialog("Edit highlight Funny face");

        expect(within(dialog).getByRole("alert")).toHaveTextContent("Could not save this highlight");
        expect(within(dialog).getByRole("button", { name: "Saving…" })).toBeDisabled();
    });
});
