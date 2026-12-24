// Loads the real styles, so the width of the chips can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import { ArchiveVideoDialog } from "./archive-video-dialog";

describe("ArchiveVideoDialog layout", () => {
    // The phone and the desktop the app is used on.
    it.for([432, 1920])("shows all ratings in one row at %i px", async (width) => {
        await page.viewport(width, 800);
        render(<ArchiveVideoDialog video={{ id: 1, rating: null, skipped: false }} onClose={vi.fn()} onConfirm={vi.fn()} />);

        const tops = screen.getAllByRole("radio").map((chip) => chip.offsetTop);
        expect(tops).toHaveLength(10);
        expect(new Set(tops).size).toBe(1);
    });
});
