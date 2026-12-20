// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { render, screen, within } from "@testing-library/react";
import { page } from "vitest/browser";
import { afterEach, describe, expect, it } from "vitest";
import { pageContainerClassName } from "@/components/layout/page-container";
import { coverageWeeks } from "./coverage-history";
import { CoverageTable } from "./coverage-table";

const totals = { lines: 100, branches: 100, functions: 100 };
// The widest values: 100 % everywhere and a change in every row.
const measurements = [
    { week: "2026-W49", date: "2026-12-01T10:00:00.000Z", commit: "622b3cb", app: { lines: 90, branches: 90, functions: 90 }, extension: totals, backend: totals },
    { week: "2026-W51", date: "2026-12-17T10:00:00.000Z", commit: "6b5f40f", app: totals, extension: { lines: 90, branches: 90, functions: 90 }, backend: { lines: 90, branches: 90, functions: 90 } },
];

/** Renders the table like on the page, at this screen width. */
async function renderAt(width: number) {
    await page.viewport(width, 900);
    render(
        <div className={pageContainerClassName}>
            <CoverageTable weeks={coverageWeeks(measurements)} label="Coverage 2026" />
        </div>,
    );
}

/** Week, app, extension and backend of the newest week. */
function cellsOfNewestWeek() {
    const rows = within(screen.getByRole("table", { name: "Coverage 2026" })).getAllByRole("row");
    // Row 0 is the header.
    return within(rows[1]).getAllByRole("cell").map((cell) => cell.getBoundingClientRect());
}

describe("CoverageTable layout", () => {
    afterEach(async () => {
        // Back to the default size of the test browser, so later tests are not affected.
        await page.viewport(414, 896);
    });

    // The smallest phone and the phone the app is used on: four columns would not fit.
    it.for([320, 432])("puts the week, app, extension and backend below each other on a %i px phone", async (width) => {
        await renderAt(width);

        const cells = cellsOfNewestWeek();
        for (let index = 1; index < cells.length; index++) {
            expect(cells[index].top).toBeGreaterThanOrEqual(cells[index - 1].bottom);
        }
        // Without the header row every part names itself.
        expect(screen.getAllByRole("columnheader", { hidden: true })[1]).not.toBeVisible();
        expect(screen.getAllByText("Extension")[1]).toBeVisible();
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    it("shows the week, app, extension and backend as columns on the 1920px desktop", async () => {
        await renderAt(1920);

        const cells = cellsOfNewestWeek();
        for (let index = 1; index < cells.length; index++) {
            expect(cells[index].top).toBeCloseTo(cells[0].top, 0);
            expect(cells[index].left).toBeGreaterThanOrEqual(cells[index - 1].right);
        }
        // The header names the parts, so the cells do not repeat them.
        expect(screen.getAllByRole("columnheader", { hidden: true })[1]).toBeVisible();
        expect(screen.getAllByText("Extension")[1]).not.toBeVisible();
    });
});
