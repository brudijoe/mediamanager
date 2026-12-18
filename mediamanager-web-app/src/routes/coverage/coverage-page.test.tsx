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
    return { week, date, commit: "622b3cb", uncommittedChanges: false, frontend: totals, backend: totals };
}

function Location() {
    return <div data-testid="path">{useLocation().pathname}</div>;
}

function renderAt(path: string) {
    render(
        <MemoryRouter initialEntries={[path]}>
            <Location />
            <Routes>
                <Route path="/coverage" element={<CoveragePage />} />
                <Route path="/coverage/:year" element={<CoverageYearPage />} />
            </Routes>
        </MemoryRouter>,
    );
}

describe("CoveragePage", () => {
    beforeEach(measureThreeWeeks);

    it("tells how to measure when there is no measurement yet", () => {
        history.splice(0, history.length);
        renderAt("/coverage");

        expect(screen.getByRole("heading", { level: 1, name: "Coverage" })).toBeInTheDocument();
        expect(screen.getByText("No coverage measured yet")).toBeInTheDocument();
        expect(screen.getByText("Run npm run coverage in the repository.")).toBeInTheDocument();
    });

    it("shows all weeks in one box that opens", async () => {
        renderAt("/coverage");

        await userEvent.click(screen.getByRole("button", { name: "All coverage (3)" }));

        const rows = within(screen.getByRole("table", { name: "All coverage" })).getAllByRole("row");
        // The header and one row per week.
        expect(rows).toHaveLength(4);
    });

    it("links each year, newest first, to its own page", async () => {
        renderAt("/coverage");

        const links = screen.getAllByRole("link");
        expect(links.map((link) => link.getAttribute("aria-label"))).toEqual(["Coverage 2027 (1)", "Coverage 2026 (2)"]);

        await userEvent.click(screen.getByRole("link", { name: "Coverage 2026 (2)" }));
        expect(screen.getByTestId("path").textContent).toBe("/coverage/2026");
    });
});

describe("CoverageYearPage", () => {
    beforeEach(measureThreeWeeks);

    it("shows only the weeks of that year, with a breadcrumb back to all coverage", async () => {
        renderAt("/coverage/2026");

        expect(screen.getByRole("heading", { level: 1, name: "Coverage 2026" })).toHaveClass("sr-only");
        const rows = within(screen.getByRole("table", { name: "Coverage 2026" })).getAllByRole("row");
        expect(rows).toHaveLength(3);
        expect(rows[1]).toHaveTextContent("Week 52");

        await userEvent.click(screen.getByRole("link", { name: "Coverage" }));
        expect(screen.getByTestId("path").textContent).toBe("/coverage");
    });

    it("says so when nothing was measured in that year", () => {
        renderAt("/coverage/2025");

        expect(screen.getByText("No coverage measured in 2025")).toBeInTheDocument();
    });
});
