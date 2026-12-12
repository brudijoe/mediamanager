import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { DialogArtist } from "./dialog-artist";

const mocks = vi.hoisted(() => ({ updateArtist: vi.fn() }));

vi.mock("@/hooks/useArtists", () => ({
    useUpdateArtist: () => ({ mutate: mocks.updateArtist, reset: vi.fn(), isPending: false, isError: false }),
}));

const artist = {
    id: 7,
    name: "IZ*ONE",
    genre: "K-Pop",
    gender: "female",
    status: "active",
} as const;

describe("DialogArtist", () => {
    it("saves a changed status when editing an artist", async () => {
        mocks.updateArtist.mockImplementation((_input, options) => {
            options.onSuccess({ ...artist, status: "disbanded" });
        });
        const user = userEvent.setup();
        render(<DialogArtist artist={artist as never} trigger={<Button>Edit IZ*ONE</Button>} />);

        await user.click(screen.getByRole("button", { name: "Edit IZ*ONE" }));
        const dialog = await screen.findByRole("dialog");
        await user.click(within(dialog).getByLabelText("Status"));
        await user.click(await screen.findByRole("option", { name: "Disbanded" }));
        await user.click(within(dialog).getByRole("button", { name: "Save artist" }));

        expect(mocks.updateArtist).toHaveBeenCalledWith(
            { id: 7, name: "IZ*ONE", genre: "K-Pop", gender: "female", status: "disbanded" },
            expect.anything(),
        );
    });

    it("accepts no name or genre longer than the backend allows", async () => {
        const user = userEvent.setup();
        render(<DialogArtist artist={artist as never} trigger={<Button>Edit IZ*ONE</Button>} />);

        await user.click(screen.getByRole("button", { name: "Edit IZ*ONE" }));
        const dialog = await screen.findByRole("dialog");

        expect(within(dialog).getByLabelText("Artist name *")).toHaveAttribute("maxlength", "100");
        expect(within(dialog).getByLabelText("Genre")).toHaveAttribute("maxlength", "100");
    });
});
