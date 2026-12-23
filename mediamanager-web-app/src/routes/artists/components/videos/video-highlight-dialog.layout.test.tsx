// Loads the real styles, so the dialog can be measured in the browser.
import "@/index.css";
import { screen, waitFor, within } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect } from "vitest";
import { testKeywords } from "@/testing/keyword-fixtures";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { testVideo } from "@/testing/video-fixtures";
import { VideoHighlightDialog } from "./video-highlight-dialog";

describe("VideoHighlightDialog layout", () => {
    test.for([
        { width: 320, height: 640 },
        { width: 432, height: 900 },
        // A phone on its side, or with the keyboard open: the fields scroll, the buttons stay.
        { width: 432, height: 320 },
    ])("keeps start and end in one line and the buttons on screen at $width×$height", async ({ width, height }, { worker }) => {
        worker.use(...createKeywordBackend(testKeywords).handlers);
        await page.viewport(width, height);
        const { user } = renderWithQueryClient(<VideoHighlightDialog video={testVideo} isPending={false} onSave={() => {}} />);
        await user.click(screen.getByRole("button", { name: /^Add highlight/ }));
        const dialog = await screen.findByRole("dialog");
        await within(dialog).findByRole("button", { name: "cute" });

        const box = (role: string, name: string) => within(dialog).getByRole(role, { name }).getBoundingClientRect();
        // The dialog zooms in, so wait until it has its place.
        await waitFor(() => {
            expect(dialog.getBoundingClientRect().top).toBeGreaterThanOrEqual(0);
            expect(box("button", "Add highlight").bottom).toBeLessThanOrEqual(height);
        });
        expect(box("textbox", "End").top).toBeCloseTo(box("textbox", "Start").top, 0);
        expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
    });
});
