import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CoverageMeasurement } from "./coverage-history";
import { CoveragePage } from "./coverage-page";
import { CoverageYearPage } from "./coverage-year-page";

// The real history grows every week; the tests fill this array instead (in place, because the
// pages hold on to the array they imported).
const history = vi.hoisted((): CoverageMeasurement[] => []);
vi.mock("./coverage-history", async (importOriginal) => ({
    ...(await importOriginal<typeof import("./coverage-history")>()),
    coverageHistory: history,
}));

/** Three weeks over the turn of the year. */
function measureThreeWeeks() {
    history.splice(
        0,
        history.length,
        measurement("2026-W51", "2026-12-18T10:00:00.000Z"),
        measurement("2026-W52", "2026-12-23T10:00:00.000Z"),
        measurement("2027-W01", "2027-01-05T10:00:00.000Z"),
    );
}

const totals = { lines: 90, branches: 80, functions: 85 };

function measurement(week: string, date: string): CoverageMeasurement {
    return { week, date, commit: "622b3cb", app: totals, extension: totals, backend: totals };
}

function Location() {
    return <div data-testid="path">{useLocation().pathname}</div>;
}

function renderAt(path: string) {
    render(
        <MemoryRouter initialEntries={[path]}>
            <Location />
            <Routes>
                <Route path="/system/coverage" element={<CoveragePage />} />
                <Route path="/system/coverage/:year" element={<CoverageYearPage />} />
            </Routes>
        </MemoryRouter>,
    );
}

/** One row per week, without the header row. */
function weekRows(table: string) {
    return within(screen.getByRole("table", { name: table })).getAllByRole("row").slice(1);
}

describe("CoveragePage", () => {
    beforeEach(measureThreeWeeks);

    it("tells how to measure when there is no measurement yet", () => {
        history.splice(0, history.length);
        renderAt("/system/coverage");

        expect(screen.getByRole("heading", { level: 1, name: "Coverage" })).toHaveClass("sr-only");
        expect(screen.getByText("No coverage measured yet")).toBeInTheDocument();
        expect(screen.getByText("The weekly workflow coverage-history.yml measures it on Sunday evening.")).toBeInTheDocument();
    });

    it("shows all weeks in one box that opens", async () => {
        renderAt("/system/coverage");

        await userEvent.click(screen.getByRole("button", { name: "All coverage (3)" }));

        expect(weekRows("All coverage")).toHaveLength(3);
    });

    it("links each year, newest first, to its own page", async () => {
        renderAt("/system/coverage");

        // The breadcrumb (System › Coverage) comes first, then the years.
        const links = screen.getAllByRole("link");
        expect(links.map((link) => link.getAttribute("aria-label") ?? link.textContent)).toEqual(["System", "Coverage", "Coverage 2027 (1)", "Coverage 2026 (2)"]);

        await userEvent.click(screen.getByRole("link", { name: "Coverage 2026 (2)" }));
        expect(screen.getByTestId("path").textContent).toBe("/system/coverage/2026");
    });
});

describe("CoverageYearPage", () => {
    beforeEach(measureThreeWeeks);

    it("shows only the weeks of that year, with a breadcrumb back to all coverage", async () => {
        renderAt("/system/coverage/2026");

        expect(screen.getByRole("heading", { level: 1, name: "Coverage 2026" })).toHaveClass("sr-only");
        const rows = weekRows("Coverage 2026");
        expect(rows).toHaveLength(2);
        expect(rows[0]).toHaveTextContent("Week 52");

        await userEvent.click(screen.getByRole("link", { name: "Coverage" }));
        expect(screen.getByTestId("path").textContent).toBe("/system/coverage");
    });

    it("says so when nothing was measured in that year", () => {
        renderAt("/system/coverage/2025");

        expect(screen.getByText("No coverage measured in 2025")).toBeInTheDocument();
    });
});
