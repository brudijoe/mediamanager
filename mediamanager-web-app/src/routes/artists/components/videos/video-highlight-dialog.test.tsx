import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { LinkDto, VideoHighlightDto } from "@/types/types";
import { VideoHighlightDialog } from "./video-highlight-dialog";

vi.mock("@/hooks/useKeywords", async () => {
    const { testKeywords } = await import("@/testing/keyword-fixtures");
    return { useKeywords: () => ({ data: testKeywords, isPending: false, isError: false }) };
});

const soomin = { id: 1, name: "SooMin", status: "active" as const, aliases: [], artistName: "tripleS" };
const nakyoung = { id: 2, name: "NaKyoung", status: "active" as const, aliases: [], artistName: "tripleS" };

const link: LinkDto = {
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
    playableInEmbed: null,
    positionSeconds: null,
    durationSeconds: 1593,
    rating: 8,
    status: "watched",
    artistId: 1,
    artistName: "tripleS",
    artistGenre: "K-Pop",
    isCollaboration: false,
    keywords: [],
    members: [soomin, nakyoung],
    highlights: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

const highlight: VideoHighlightDto = {
    id: 3,
    linkId: 7,
    description: "Funny face",
    positionSeconds: 325,
    keywords: ["funny"],
    members: [soomin],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

function renderDialog(props: Partial<Parameters<typeof VideoHighlightDialog>[0]> = {}) {
    const onSave = vi.fn();
    render(<VideoHighlightDialog link={link} isPending={false} onSave={onSave} {...props} />);
    return { onSave };
}

describe("VideoHighlightDialog", () => {
    it("adds a highlight with description, timestamp, members and keywords", async () => {
        const user = userEvent.setup();
        const { onSave } = renderDialog();

        await user.click(screen.getByRole("button", { name: "Add highlight to First video" }));
        const dialog = screen.getByRole("dialog");
        await user.type(within(dialog).getByLabelText("Description"), "  Dance break  ");
        await user.type(within(dialog).getByLabelText("Timestamp"), "05:25");
        await user.click(within(dialog).getByRole("checkbox", { name: "NaKyoung" }));
        await user.click(within(dialog).getByRole("checkbox", { name: "cute" }));
        await user.click(within(dialog).getByRole("button", { name: "Save highlight" }));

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

    it("prefills an existing highlight and saves it under its ID", async () => {
        const user = userEvent.setup();
        const { onSave } = renderDialog({ highlight });

        await user.click(screen.getByRole("button", { name: "Edit highlight Funny face" }));
        const dialog = screen.getByRole("dialog");
        expect(within(dialog).getByLabelText("Description")).toHaveValue("Funny face");
        expect(within(dialog).getByLabelText("Timestamp")).toHaveValue("05:25");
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

    it("blocks saving while the timestamp is invalid", async () => {
        const user = userEvent.setup();
        const { onSave } = renderDialog();

        await user.click(screen.getByRole("button", { name: "Add highlight to First video" }));
        const dialog = screen.getByRole("dialog");
        await user.type(within(dialog).getByLabelText("Description"), "Dance break");
        await user.type(within(dialog).getByLabelText("Timestamp"), "05:61");

        expect(within(dialog).getByLabelText("Timestamp")).toHaveAttribute("aria-invalid", "true");
        expect(within(dialog).getByRole("button", { name: "Save highlight" })).toBeDisabled();
        expect(onSave).not.toHaveBeenCalled();
    });

    it("shows the save error from the server and the pending state", async () => {
        const user = userEvent.setup();
        renderDialog({ highlight, isPending: true, error: "Could not save this highlight" });

        await user.click(screen.getByRole("button", { name: "Edit highlight Funny face" }));
        const dialog = screen.getByRole("dialog");

        expect(within(dialog).getByRole("alert")).toHaveTextContent("Could not save this highlight");
        expect(within(dialog).getByRole("button", { name: "Saving…" })).toBeDisabled();
    });
});
