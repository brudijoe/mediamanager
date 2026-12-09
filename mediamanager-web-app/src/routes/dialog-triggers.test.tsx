import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { Header } from "@/components/layout/header";
import { MusicPage } from "./music/music-page";
import { EntertainmentPage } from "./entertainment/entertainment-page";
import { DialogLinkInline } from "./videos/components/dialog-link-inline";

vi.mock("@/hooks/useLinks", () => ({
    useCreateLink: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
}));
vi.mock("@/hooks/useAlbums", () => ({
    useAlbums: () => ({ data: [], isPending: false, isError: false }),
    useCreateAlbum: () => ({ mutate: vi.fn(), reset: vi.fn(), isPending: false, isError: false }),
}));
vi.mock("@/components/system-status", () => ({
    SystemStatus: () => null,
    SystemStatusDot: () => null,
    SystemStatusDialog: () => null,
}));

// Base UI triggers already render a <button>. A nested <button> is invalid HTML,
// and a render function that drops its props loses the click handler.
describe("dialog triggers", () => {
    it.each([
        ["Add music", MusicPage],
        ["Add entertainment", EntertainmentPage],
        ["Add link", DialogLinkInline],
    ])("%s opens its dialog", async (buttonName, Page) => {
        const user = userEvent.setup();
        render(<Page />);

        await user.click(screen.getByRole("button", { name: buttonName }));

        expect(await screen.findByRole("dialog")).toBeInTheDocument();
        expect(document.querySelector("button button")).toBeNull();
    });

    it("renders the header menu trigger without nesting interactive elements", () => {
        render(
            <MemoryRouter>
                <Header />
            </MemoryRouter>,
        );

        expect(screen.getByRole("button", { name: "Open menu" })).toBeInTheDocument();
        expect(document.querySelector("a button, button button")).toBeNull();
    });
});
