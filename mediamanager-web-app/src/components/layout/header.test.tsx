import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { Header } from "./header";

vi.mock("@/components/system-status", () => ({
    SystemStatus: () => null,
    SystemStatusDot: () => null,
    SystemStatusDialog: ({ open }: { open: boolean }) => (open ? <p>Status dialog</p> : null),
}));

function renderHeader() {
    render(
        <MemoryRouter>
            <Header />
        </MemoryRouter>,
    );
}

const GITHUB_URL = "https://github.com/brudijoe/mediamanager";

describe("Header", () => {
    it("links the finished main pages and hides the Entertainment placeholder", () => {
        renderHeader();

        const navigation = screen.getByRole("navigation", { name: "Main categories" });
        const labels = within(navigation).getAllByRole("link").map((video) => video.textContent);
        // Videos and Music look alike, so they sit side by side; Artists links to both.
        expect(labels).toEqual(["Videos", "Music", "Artists"]);
    });

    it("links the logo to the videos page", () => {
        renderHeader();

        expect(screen.getByRole("link", { name: "Mediamanager home" })).toHaveAttribute(
            "href",
            "/videos",
        );
    });

    it("links the GitHub repository in a new tab", () => {
        renderHeader();

        const video = screen.getByRole("link", { name: "GitHub repository" });
        expect(video).toHaveAttribute("href", GITHUB_URL);
        expect(video).toHaveAttribute("target", "_blank");
    });

    it("links the keywords and coverage pages next to the utilities, not in the main navigation", () => {
        renderHeader();

        const navigation = screen.getByRole("navigation", { name: "Main categories" });
        expect(within(navigation).queryByRole("link", { name: "Keywords" })).not.toBeInTheDocument();
        expect(within(navigation).queryByRole("link", { name: "Coverage" })).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Keywords" })).toHaveAttribute("href", "/keywords");
        expect(screen.getByRole("link", { name: "Coverage" })).toHaveAttribute("href", "/coverage");
    });

    it("shows the keywords link with a visible label and separates GitHub from the utilities", () => {
        renderHeader();

        expect(screen.getByRole("link", { name: "Keywords" })).toHaveTextContent("Keywords");
        expect(screen.getByRole("separator")).toHaveAttribute("aria-orientation", "vertical");
    });

    it("shows only keywords, coverage, system status and GitHub in the mobile menu", async () => {
        const user = userEvent.setup();
        renderHeader();

        await user.click(screen.getByRole("button", { name: "Open menu" }));

        const menu = await screen.findByRole("dialog", { name: "Menu" });
        expect(within(menu).getByRole("button", { name: "System status" })).toBeInTheDocument();
        // The main pages are already in the header, so the menu only has these links.
        const links = within(menu).getAllByRole("link");
        expect(links).toHaveLength(3);
        expect(links[0]).toHaveAccessibleName("Keywords");
        expect(links[0]).toHaveAttribute("href", "/keywords");
        expect(links[1]).toHaveAccessibleName("Coverage");
        expect(links[1]).toHaveAttribute("href", "/coverage");
        expect(links[2]).toHaveAccessibleName("GitHub repository");
        expect(links[2]).toHaveAttribute("href", GITHUB_URL);
    });

    it("keeps the main pages usable while the mobile menu is open", async () => {
        const user = userEvent.setup();
        renderHeader();

        await user.click(screen.getByRole("button", { name: "Open menu" }));
        await screen.findByRole("dialog", { name: "Menu" });

        const navigation = screen.getByRole("navigation", { name: "Main categories" });
        await user.click(within(navigation).getByRole("link", { name: "Artists" }));

        await waitFor(() => {
            expect(screen.queryByRole("dialog", { name: "Menu" })).not.toBeInTheDocument();
        });
    });

    it("closes the mobile menu with the same header button", async () => {
        const user = userEvent.setup();
        renderHeader();

        await user.click(screen.getByRole("button", { name: "Open menu" }));
        await screen.findByRole("dialog", { name: "Menu" });
        await user.click(screen.getByRole("button", { name: "Close menu" }));

        await waitFor(() => {
            expect(screen.queryByRole("dialog", { name: "Menu" })).not.toBeInTheDocument();
        });
    });

    it("closes the mobile menu when opening the keywords page", async () => {
        const user = userEvent.setup();
        renderHeader();

        await user.click(screen.getByRole("button", { name: "Open menu" }));
        const menu = await screen.findByRole("dialog", { name: "Menu" });
        await user.click(within(menu).getByRole("link", { name: "Keywords" }));

        await waitFor(() => {
            expect(screen.queryByRole("dialog", { name: "Menu" })).not.toBeInTheDocument();
        });
    });

    it("opens the system status from the mobile menu", async () => {
        const user = userEvent.setup();
        renderHeader();

        await user.click(screen.getByRole("button", { name: "Open menu" }));
        const menu = await screen.findByRole("dialog", { name: "Menu" });
        await user.click(within(menu).getByRole("button", { name: "System status" }));

        expect(screen.getByText("Status dialog")).toBeInTheDocument();
        await waitFor(() => {
            expect(screen.queryByRole("dialog", { name: "Menu" })).not.toBeInTheDocument();
        });
    });
});
