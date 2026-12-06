import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { Header } from "./header";

vi.mock("@/components/system-status", () => ({ SystemStatus: () => null }));

describe("Header", () => {
    it("links the finished main pages and hides the Entertainment placeholder", () => {
        render(
            <MemoryRouter>
                <Header />
            </MemoryRouter>,
        );

        const navigation = screen.getByRole("navigation", { name: "Main categories" });
        const labels = within(navigation).getAllByRole("link").map((link) => link.textContent);
        expect(labels).toEqual(["Videos", "Artists", "Music"]);
    });
});
