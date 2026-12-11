import { render, screen, within } from "@testing-library/react";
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
    it("names the submit button after adding a member", async () => {
        const { onSave, user } = renderDialog();

        await user.click(screen.getByRole("button", { name: "Add member" }));
        const dialog = screen.getByRole("dialog");
        await user.type(within(dialog).getByLabelText("Display name"), "SeoYeon");
        await user.click(within(dialog).getByRole("button", { name: "Add member" }));

        expect(onSave).toHaveBeenCalledWith(
            1,
            { name: "SeoYeon", status: "active", aliases: [] },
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
