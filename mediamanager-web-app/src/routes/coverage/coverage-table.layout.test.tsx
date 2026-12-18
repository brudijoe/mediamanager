// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { pageContainerClassName } from "@/components/layout/page-container";
import { coverageWeeks } from "./coverage-history";
import { CoverageTable } from "./coverage-table";

const totals = { lines: 100, branches: 100, functions: 100 };
// The widest values: 100 % everywhere and a change in every row.
const measurements = [
    { week: "2026-W49", date: "2026-12-01T10:00:00.000Z", commit: "622b3cb", uncommittedChanges: false, frontend: { lines: 90, branches: 90, functions: 90 }, backend: totals },
    { week: "2026-W51", date: "2026-12-17T10:00:00.000Z", commit: "6b5f40f", uncommittedChanges: true, frontend: totals, backend: { lines: 90, branches: 90, functions: 90 } },
];

describe("CoverageTable layout", () => {
    // The smallest phone and the phone the app is used on: three columns without horizontal scrolling.
    it.for([320, 432])("fits a %i px phone without horizontal scrolling", async (width) => {
        await page.viewport(width, 800);
        render(
            <div className={pageContainerClassName}>
                <CoverageTable weeks={coverageWeeks(measurements)} label="Coverage 2026" />
            </div>,
        );

        const table = screen.getByRole("table", { name: "Coverage 2026" }).getBoundingClientRect();
        expect(table.right).toBeLessThanOrEqual(window.innerWidth);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });
});
