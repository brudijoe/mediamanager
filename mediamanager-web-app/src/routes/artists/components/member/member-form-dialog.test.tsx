import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { MemberDto } from "@/api/artists";
import { MemberFormDialog } from "./member-form-dialog";

const soomin: MemberDto = {
    id: 3,
    artistId: 1,
    idolId: null,
    name: "SooMin",
    status: "active",
    aliases: [],
    imageSourceUrl: null,
    imageFile: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

function renderDialog(props: { member?: MemberDto; isPending?: boolean } = {}) {
    const onSave = vi.fn();
    render(
        <MemberFormDialog
            artistId={1}
            member={props.member}
            isPending={props.isPending ?? false}
            onSave={onSave}
        />,
    );
    return { onSave, user: userEvent.setup() };
}

describe("MemberFormDialog", () => {
    it("discards unsaved input when the user cancels", async () => {
        const { onSave, user } = renderDialog({ member: soomin });

        await user.click(screen.getByRole("button", { name: "Edit" }));
        await user.clear(within(screen.getByRole("dialog")).getByLabelText("Display name"));
        await user.type(within(screen.getByRole("dialog")).getByLabelText("Display name"), "Typo");
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

        // Opening again shows the saved name, not the cancelled input.
        await user.click(screen.getByRole("button", { name: "Edit" }));
        expect(within(screen.getByRole("dialog")).getByLabelText("Display name")).toHaveValue("SooMin");
        expect(onSave).not.toHaveBeenCalled();
    });

    it("names the submit button after adding a member", async () => {
        const { onSave, user } = renderDialog();

        await user.click(screen.getByRole("button", { name: "Add member" }));
        const dialog = screen.getByRole("dialog");
        await user.type(within(dialog).getByLabelText("Display name"), "SeoYeon");
        await user.click(within(dialog).getByRole("button", { name: "Add member" }));

        expect(onSave).toHaveBeenCalledWith(
            1,
            { name: "SeoYeon", status: "active", aliases: [], imageSourceUrl: null },
            expect.any(Function),
        );
    });

    it("sends the picture link and removes the picture when the field is emptied", async () => {
        const { onSave, user } = renderDialog({
            member: { ...soomin, imageSourceUrl: "https://kprofiles.com/soomin.jpg", imageFile: "members/a.jpg" },
        });

        await user.click(screen.getByRole("button", { name: "Edit" }));
        const input = within(screen.getByRole("dialog")).getByLabelText("Picture link");
        expect(input).toHaveValue("https://kprofiles.com/soomin.jpg");
        await user.clear(input);
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save member" }));

        expect(onSave).toHaveBeenCalledWith(
            1,
            expect.objectContaining({ name: "SooMin", imageSourceUrl: null }),
            expect.any(Function),
        );
    });

    it("shows Adding… while a new member is being saved", async () => {
        const { user } = renderDialog({ isPending: true });

        await user.click(screen.getByRole("button", { name: "Add member" }));

        expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Adding…" })).toBeDisabled();
    });

    it("names the submit button after saving an existing member", async () => {
        const { user } = renderDialog({ member: soomin });

        await user.click(screen.getByRole("button", { name: "Edit" }));

        expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Save member" })).toBeEnabled();
    });
});
