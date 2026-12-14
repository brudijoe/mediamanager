import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { VideoHighlightDto } from "@/types/types";
import { DeleteVideoHighlightButton } from "./delete-video-highlight-button";

const highlight: VideoHighlightDto = {
    id: 3,
    videoId: 7,
    description: "Funny face",
    positionSeconds: 325,
    keywords: [],
    members: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("DeleteVideoHighlightButton", () => {
    it("asks for confirmation and closes once the delete succeeded", async () => {
        const user = userEvent.setup();
        const onDelete = vi.fn();
        render(<DeleteVideoHighlightButton highlight={highlight} isPending={false} onDelete={onDelete} />);

        await user.click(screen.getByRole("button", { name: "Delete highlight Funny face" }));
        const dialog = screen.getByRole("dialog");
        expect(within(dialog).getByText("Delete this highlight?")).toBeInTheDocument();
        expect(onDelete).not.toHaveBeenCalled();

        await user.click(within(dialog).getByRole("button", { name: "Delete highlight" }));
        expect(onDelete).toHaveBeenCalledOnce();

        const onSuccess = onDelete.mock.calls[0][0] as () => void;
        act(() => onSuccess());
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("does not delete when the user cancels", async () => {
        const user = userEvent.setup();
        const onDelete = vi.fn();
        render(<DeleteVideoHighlightButton highlight={highlight} isPending={false} onDelete={onDelete} />);

        await user.click(screen.getByRole("button", { name: "Delete highlight Funny face" }));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(onDelete).not.toHaveBeenCalled();
    });

    it("shows the delete error inside the dialog", async () => {
        const user = userEvent.setup();
        render(
            <DeleteVideoHighlightButton
                highlight={highlight}
                isPending={false}
                error="Could not delete this highlight"
                onDelete={vi.fn()}
            />,
        );

        await user.click(screen.getByRole("button", { name: "Delete highlight Funny face" }));

        expect(within(screen.getByRole("dialog")).getByRole("alert"))
            .toHaveTextContent("Could not delete this highlight");
    });

    it("disables the trigger while a delete is running", () => {
        render(<DeleteVideoHighlightButton highlight={highlight} isPending onDelete={vi.fn()} />);

        expect(screen.getByRole("button", { name: "Delete highlight Funny face" })).toBeDisabled();
    });
});
