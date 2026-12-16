import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DeleteIconButton } from "./delete-icon-button";

function renderButton(props: Partial<Parameters<typeof DeleteIconButton>[0]> = {}) {
    const onConfirm = vi.fn();
    render(
        <DeleteIconButton
            thing="highlight"
            label="Delete highlight Funny face"
            description="Funny face"
            isPending={false}
            onConfirm={onConfirm}
            {...props}
        />,
    );
    return { onConfirm, user: userEvent.setup() };
}

describe("DeleteIconButton", () => {
    it("asks first and closes once the delete succeeded", async () => {
        const { onConfirm, user } = renderButton();

        await user.click(screen.getByRole("button", { name: "Delete highlight Funny face" }));
        const dialog = screen.getByRole("dialog", { name: "Delete this highlight?" });
        expect(onConfirm).not.toHaveBeenCalled();

        await user.click(within(dialog).getByRole("button", { name: "Delete highlight" }));

        expect(onConfirm).toHaveBeenCalledOnce();
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("does not delete when the user cancels", async () => {
        const { onConfirm, user } = renderButton();

        await user.click(screen.getByRole("button", { name: "Delete highlight Funny face" }));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(onConfirm).not.toHaveBeenCalled();
    });

    it("stays open and shows the error when the delete fails", async () => {
        const onConfirm = vi.fn().mockRejectedValue(new Error("Database is offline"));
        const { user } = renderButton({ onConfirm, error: "Database is offline" });

        await user.click(screen.getByRole("button", { name: "Delete highlight Funny face" }));
        const dialog = screen.getByRole("dialog");
        await user.click(within(dialog).getByRole("button", { name: "Delete highlight" }));

        expect(within(dialog).getByRole("alert")).toHaveTextContent("Database is offline");
        expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("disables the trigger while a delete is running", () => {
        renderButton({ isPending: true });

        expect(screen.getByRole("button", { name: "Delete highlight Funny face" })).toBeDisabled();
    });
});
