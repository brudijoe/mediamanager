import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { coverageWeeks, type CoverageMeasurement } from "./coverage-history";
import { CoverageTable } from "./coverage-table";

function measurement(overrides: Partial<CoverageMeasurement>): CoverageMeasurement {
    return {
        week: "2026-W49",
        date: "2026-12-01T10:00:00.000Z",
        commit: "622b3cb",
        uncommittedChanges: false,
        frontend: { lines: 80, branches: 70, functions: 75 },
        backend: { lines: 90, branches: 85, functions: 88 },
        ...overrides,
    };
}

const older = measurement({});
const newer = measurement({
    week: "2026-W51",
    date: "2026-12-17T10:00:00.000Z",
    commit: "6b5f40f",
    uncommittedChanges: true,
    // Lines rose and branches fell by more than half a point; functions changed only a little.
    frontend: { lines: 81.5, branches: 69.25, functions: 75.3 },
    backend: { lines: 90, branches: 85, functions: 88 },
});

/** The cells of one row: week, frontend, backend. */
function cellsOfRow(index: number) {
    const rows = within(screen.getByRole("table", { name: "Coverage 2026" })).getAllByRole("row");
    // Row 0 is the header.
    return within(rows[index + 1]).getAllByRole("cell");
}

describe("CoverageTable", () => {
    it("shows the newest week first, with the day and commit of its measurement", () => {
        render(<CoverageTable weeks={coverageWeeks([older, newer])} label="Coverage 2026" />);

        const [measured] = cellsOfRow(0);
        expect(measured).toHaveTextContent("Week 51");
        expect(measured).toHaveTextContent("17.12.2026");
        // Measured before committing: the numbers belong to the commit that follows 6b5f40f.
        expect(measured).toHaveTextContent("after 6b5f40f");
        expect(cellsOfRow(1)[0]).toHaveTextContent("Week 49");
        expect(cellsOfRow(1)[0]).toHaveTextContent("622b3cb");
        expect(cellsOfRow(1)[0]).not.toHaveTextContent("after");
    });

    it("shows lines, branches and functions of frontend and backend", () => {
        render(<CoverageTable weeks={coverageWeeks([older])} label="Coverage 2026" />);

        const [, frontend, backend] = cellsOfRow(0);
        expect(frontend).toHaveTextContent("Lines80.00 %");
        expect(frontend).toHaveTextContent("Branches70.00 %");
        expect(frontend).toHaveTextContent("Functions75.00 %");
        expect(backend).toHaveTextContent("Lines90.00 %");
    });

    it("shows the change since the week before, green when it rose and red when it fell", () => {
        render(<CoverageTable weeks={coverageWeeks([older, newer])} label="Coverage 2026" />);

        const [, frontend, backend] = cellsOfRow(0);
        expect(within(frontend).getByText("+1.50")).toHaveClass("text-success");
        expect(within(frontend).getByText("−0.75")).toHaveClass("text-destructive");
        // Changes below half a point are noise between runs and are left out.
        expect(within(frontend).queryByText("+0.30")).not.toBeInTheDocument();
        // Unchanged values and the oldest week show no change at all.
        expect(backend.textContent).not.toMatch(/[+−]/);
        expect(cellsOfRow(1)[1].textContent).not.toMatch(/[+−]/);
    });
});
