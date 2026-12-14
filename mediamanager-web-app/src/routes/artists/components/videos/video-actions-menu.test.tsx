import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { VideoDto } from "@/types/types";
import { VideoActionsMenu } from "./video-actions-menu";

const video = {
    id: 7,
    url: "https://youtube.com/watch?v=first",
    title: "First video",
    channelName: "Example Channel",
    publishedAt: "2026-11-30",
} as VideoDto;

function renderMenu(overrides: Partial<Parameters<typeof VideoActionsMenu>[0]> = {}) {
    const props = {
        video,
        onEdit: vi.fn(),
        isDeleting: false,
        onDelete: vi.fn(),
        ...overrides,
    };
    render(<VideoActionsMenu {...props} />);
    return props;
}

async function openMenu() {
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "More actions for First video" }));
    return user;
}

describe("VideoActionsMenu", () => {
    it("lists the actions with a text label", async () => {
        renderMenu();
        await openMenu();

        expect(await screen.findByRole("menuitem", { name: "Video info" })).toBeInTheDocument();
        expect(screen.getByRole("menuitem", { name: "Edit details" })).toBeInTheDocument();
        expect(screen.getByRole("menuitem", { name: "Delete video" })).toBeInTheDocument();
    });

    it("opens the video info dialog", async () => {
        renderMenu();
        const user = await openMenu();

        await user.click(await screen.findByRole("menuitem", { name: "Video info" }));

        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("Video Information")).toBeInTheDocument();
        expect(within(dialog).getByText("Example Channel")).toBeInTheDocument();
    });

    it("calls onEdit", async () => {
        const { onEdit } = renderMenu();
        const user = await openMenu();

        await user.click(await screen.findByRole("menuitem", { name: "Edit details" }));

        expect(onEdit).toHaveBeenCalledOnce();
    });

    it("asks for confirmation before deleting and closes once it succeeded", async () => {
        const onDelete = vi.fn();
        renderMenu({ onDelete });
        const user = await openMenu();

        await user.click(await screen.findByRole("menuitem", { name: "Delete video" }));
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("Delete this video?")).toBeInTheDocument();
        expect(onDelete).not.toHaveBeenCalled();

        await user.click(within(dialog).getByRole("button", { name: "Delete video" }));
        expect(onDelete).toHaveBeenCalledOnce();

        const onSuccess = onDelete.mock.calls[0][0] as () => void;
        act(() => onSuccess());
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("disables delete while a delete is running", async () => {
        renderMenu({ isDeleting: true });
        await openMenu();

        expect(await screen.findByRole("menuitem", { name: "Delete video" })).toHaveAttribute("aria-disabled", "true");
    });
});
