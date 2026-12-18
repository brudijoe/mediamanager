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
    status: "watched",
    artistId: 1,
    artistName: "tripleS",
    isCollaboration: false,
    keywords: [],
    members: [soomin, nakyoung],
    highlights: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

const highlight: VideoHighlightDto = {
    id: 3,
    videoId: 7,
    description: "Funny face",
    positionSeconds: 325,
    keywords: ["funny"],
    members: [soomin],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

function renderDialog(worker: SetupWorker, props: Partial<Parameters<typeof VideoHighlightDialog>[0]> = {}) {
    worker.use(...createKeywordBackend(testKeywords).handlers);
    const onSave = vi.fn();
    const { user } = renderWithQueryClient(<VideoHighlightDialog video={video} isPending={false} onSave={onSave} {...props} />);

    // Opens the dialog and waits for the keywords, which the dialog loads itself.
    async function openDialog(buttonName: string) {
        await user.click(screen.getByRole("button", { name: buttonName }));
        const dialog = screen.getByRole("dialog");
        await within(dialog).findByRole("checkbox", { name: "cute" });
        return dialog;
    }

    return { onSave, user, openDialog };
}

describe("VideoHighlightDialog", () => {
    test("adds a highlight with description, timestamp, members and keywords", async ({ worker }) => {
        const { onSave, user, openDialog } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await user.type(within(dialog).getByLabelText("Description"), "  Dance break  ");
        await user.type(within(dialog).getByLabelText("Time"), "05:25");
        await user.click(within(dialog).getByRole("checkbox", { name: "NaKyoung" }));
        await user.click(within(dialog).getByRole("checkbox", { name: "cute" }));
        await user.click(within(dialog).getByRole("button", { name: "Add highlight" }));

        expect(onSave).toHaveBeenCalledWith(7, undefined, {
            description: "Dance break",
            positionSeconds: 325,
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
        expect(within(dialog).getByLabelText("Time")).toHaveValue("05:25");
        expect(within(dialog).getByRole("checkbox", { name: "SooMin" })).toBeChecked();
        expect(within(dialog).getByRole("checkbox", { name: "funny" })).toBeChecked();

        await user.click(within(dialog).getByRole("checkbox", { name: "SooMin" }));
        await user.click(within(dialog).getByRole("button", { name: "Save highlight" }));

        expect(onSave).toHaveBeenCalledWith(7, 3, {
            description: "Funny face",
            positionSeconds: 325,
            memberIds: [],
            keywords: ["funny"],
        }, expect.any(Function));
    });

    test("blocks saving while the timestamp is invalid", async ({ worker }) => {
        const { onSave, user, openDialog } = renderDialog(worker);

        const dialog = await openDialog("Add highlight to First video");
        await user.type(within(dialog).getByLabelText("Description"), "Dance break");
        await user.type(within(dialog).getByLabelText("Time"), "05:61");

        expect(within(dialog).getByLabelText("Time")).toHaveAttribute("aria-invalid", "true");
        expect(within(dialog).getByRole("button", { name: "Add highlight" })).toBeDisabled();
        expect(onSave).not.toHaveBeenCalled();
    });

    test("shows the save error from the server and the pending state", async ({ worker }) => {
        const { openDialog } = renderDialog(worker, { highlight, isPending: true, error: "Could not save this highlight" });

        const dialog = await openDialog("Edit highlight Funny face");

        expect(within(dialog).getByRole("alert")).toHaveTextContent("Could not save this highlight");
        expect(within(dialog).getByRole("button", { name: "Saving…" })).toBeDisabled();
    });
});
