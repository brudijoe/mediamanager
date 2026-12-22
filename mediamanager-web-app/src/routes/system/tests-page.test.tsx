import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import type { CoverageMeasurement } from "@/routes/coverage/coverage-history";
import { TestsPage } from "./tests-page";

const history = vi.hoisted((): CoverageMeasurement[] => []);
vi.mock("@/routes/coverage/coverage-history", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/routes/coverage/coverage-history")>()),
    coverageHistory: history,
}));

const totals = { lines: 90, branches: 80, functions: 85 };

function renderPage() {
    render(
        <MemoryRouter>
            <TestsPage />
        </MemoryRouter>,
    );
}

describe("TestsPage", () => {
    it("tells when the tests are counted while there is no count yet", () => {
        history.splice(0, history.length, { week: "2026-W51", date: "2026-12-20T20:00:00.000Z", commit: "6ea1f41", backend: totals });
        renderPage();

        expect(screen.getByText("No tests counted yet")).toBeInTheDocument();
        expect(screen.getByText("The weekly workflow coverage-history.yml counts them on Sunday evening.")).toBeInTheDocument();
    });

    it("shows each counted week, newest first, with the change since the week before", () => {
        history.splice(
            0,
            history.length,
            { week: "2026-W52", date: "2026-12-27T20:00:00.000Z", commit: "622b3cb", backend: totals, tests: { app: 800, extension: 200, backend: 300 } },
            { week: "2027-W01", date: "2027-01-03T20:00:00.000Z", commit: "7c1d2e3", backend: totals, tests: { app: 812, extension: 200, backend: 298 } },
        );
        renderPage();

        const rows = within(screen.getByRole("table", { name: "Tests" })).getAllByRole("row").slice(1);
        expect(rows).toHaveLength(2);
        expect(rows[0]).toHaveTextContent("Week 1");
        expect(within(rows[0]).getByText("+12")).toHaveClass("text-success");
        // A lost test is worth a look.
        expect(within(rows[0]).getByText("−2")).toHaveClass("text-destructive");
        expect(within(rows[0]).getByText("1,310")).toBeInTheDocument();
        expect(within(rows[0]).getByText("+10")).toBeInTheDocument();
        // The first counted week has nothing to compare with.
        expect(within(rows[1]).queryByText(/^[+−]/)).not.toBeInTheDocument();
    });
});
