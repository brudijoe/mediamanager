import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { CoverageMeasurement } from "./coverage-history";
import { CoverageTable } from "./coverage-table";

function measurement(overrides: Partial<CoverageMeasurement>): CoverageMeasurement {
    return {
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
    date: "2026-12-17T10:00:00.000Z",
    commit: "6b5f40f",
    uncommittedChanges: true,
    frontend: { lines: 80.4, branches: 69.75, functions: 75 },
    backend: { lines: 90, branches: 85, functions: 88 },
});

/** The cells of one row: measured, frontend, backend. */
function cellsOfRow(index: number) {
    const rows = within(screen.getByRole("table", { name: "Coverage history" })).getAllByRole("row");
    // Row 0 is the header.
    return within(rows[index + 1]).getAllByRole("cell");
}

describe("CoverageTable", () => {
    it("shows the newest measurement first, with its date and commit", () => {
        render(<CoverageTable measurements={[older, newer]} />);

        const [measured] = cellsOfRow(0);
        expect(measured).toHaveTextContent("17.12.2026");
        // Measured before committing: the numbers belong to changes on top of this commit.
        expect(measured).toHaveTextContent("6b5f40f + changes");
        expect(cellsOfRow(1)[0]).toHaveTextContent("622b3cb");
        expect(cellsOfRow(1)[0]).not.toHaveTextContent("changes");
    });

    it("shows lines, branches and functions of frontend and backend", () => {
        render(<CoverageTable measurements={[older]} />);

        const [, frontend, backend] = cellsOfRow(0);
        expect(frontend).toHaveTextContent("Lines80.00 %");
        expect(frontend).toHaveTextContent("Branches70.00 %");
        expect(frontend).toHaveTextContent("Functions75.00 %");
        expect(backend).toHaveTextContent("Lines90.00 %");
    });

    it("shows the change since the measurement before, green when it rose and red when it fell", () => {
        render(<CoverageTable measurements={[older, newer]} />);

        const [, frontend, backend] = cellsOfRow(0);
        expect(within(frontend).getByText("+0.40")).toHaveClass("text-success");
        expect(within(frontend).getByText("−0.25")).toHaveClass("text-destructive");
        // Unchanged values and the oldest measurement show no change at all.
        expect(backend.textContent).not.toMatch(/[+−]/);
        expect(cellsOfRow(1)[1].textContent).not.toMatch(/[+−]/);
    });
});
