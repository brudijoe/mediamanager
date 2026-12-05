import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { DialogArtist } from "./dialog-artist";

const mocks = vi.hoisted(() => ({ createArtist: vi.fn(), updateArtist: vi.fn() }));

vi.mock("@/hooks/useArtists", () => ({
    useCreateArtist: () => ({ mutate: mocks.createArtist, reset: vi.fn(), isPending: false, isError: false }),
    useUpdateArtist: () => ({ mutate: mocks.updateArtist, reset: vi.fn(), isPending: false, isError: false }),
}));

describe("DialogArtist", () => {
    it("creates a new artist from an empty form", async () => {
        mocks.createArtist.mockImplementation((_input, options) => {
            options.onSuccess({ id: 2, name: "fromis_9", genre: null, gender: "mixed" });
        });
        const user = userEvent.setup();
        render(<DialogArtist trigger={<Button>Add artist</Button>} />);

        await user.click(screen.getByRole("button", { name: "Add artist" }));
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByLabelText("Artist name *")).toHaveValue("");

        await user.type(within(dialog).getByLabelText("Artist name *"), "fromis_9");
        await user.click(within(dialog).getByRole("button", { name: "Create artist" }));

        expect(mocks.createArtist).toHaveBeenCalledWith(
            { name: "fromis_9", genre: null, gender: "mixed" },
            expect.anything(),
        );
        expect(mocks.updateArtist).not.toHaveBeenCalled();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
});
