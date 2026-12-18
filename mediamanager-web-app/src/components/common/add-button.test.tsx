// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { AddButton } from "./add-button";

describe("AddButton", () => {
    it("keeps its label for screen readers", () => {
        render(<AddButton label="Add link" />);

        expect(screen.getByRole("button", { name: "Add link" })).toBeInTheDocument();
    });

    it("shows only the icon on the phone", async () => {
        await page.viewport(432, 800);
        render(<AddButton label="Add link" />);

        // Square icon button, no visible text.
        const button = screen.getByRole("button", { name: "Add link" }).getBoundingClientRect();
        expect(button.width).toBe(button.height);
    });

    it("shows the label on the desktop", async () => {
        await page.viewport(1920, 1000);
        render(<AddButton label="Add link" />);

        const button = screen.getByRole("button", { name: "Add link" });
        expect(button.getBoundingClientRect().width).toBeGreaterThan(50);
    });
});
