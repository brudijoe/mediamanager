import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DialogMusic } from "./dialog-music";

const mocks = vi.hoisted(() => ({
    createAlbum: {
        mutate: vi.fn(),
        reset: vi.fn(),
        isPending: false,
        isError: false,
        error: null as Error | null,
    },
}));

vi.mock("@/hooks/useAlbums", () => ({ useCreateAlbum: () => mocks.createAlbum }));

beforeEach(() => {
    mocks.createAlbum = { mutate: vi.fn(), reset: vi.fn(), isPending: false, isError: false, error: null };
});

describe("DialogMusic", () => {
    it("adds an album from a trimmed link", async () => {
        const user = userEvent.setup();
        render(<DialogMusic />);

        await user.click(screen.getByRole("button", { name: "Add music" }));
        await user.type(
            screen.getByLabelText("Album link"),
            "  https://music.youtube.com/playlist?list=OLAK5uy_keT1bopQp2dyhfNj8zQPARC-_nTP8Ibeo  ",
        );
        await user.click(screen.getByRole("button", { name: "Add album" }));

        expect(mocks.createAlbum.mutate).toHaveBeenCalledWith(
            { url: "https://music.youtube.com/playlist?list=OLAK5uy_keT1bopQp2dyhfNj8zQPARC-_nTP8Ibeo" },
            expect.anything(),
        );
    });

    it("accepts no link longer than the backend allows", async () => {
        const user = userEvent.setup();
        render(<DialogMusic />);

        await user.click(screen.getByRole("button", { name: "Add music" }));

        expect(screen.getByLabelText("Album link")).toHaveAttribute("maxlength", "2048");
    });

    it("shows the error from the backend", async () => {
        mocks.createAlbum = { ...mocks.createAlbum, isError: true, error: new Error("This album has already been added.") };
        const user = userEvent.setup();
        render(<DialogMusic />);

        await user.click(screen.getByRole("button", { name: "Add music" }));

        expect(await screen.findByText("This album has already been added.")).toBeInTheDocument();
    });
});
