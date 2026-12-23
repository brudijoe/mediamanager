import { screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { beforeEach, describe, expect, vi } from "vitest";
import type { CoverageMeasurement } from "@/routes/coverage/coverage-history";
import { healthHandler, operational } from "@/testing/msw/health";
import { systemFailureHandler, systemHandler } from "@/testing/msw/system";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { OldCoverageRedirect } from "./old-coverage-redirect";
import { SystemPage } from "./system-page";

// The real history grows every week; the tests fill this array instead.
const history = vi.hoisted((): CoverageMeasurement[] => []);
vi.mock("@/routes/coverage/coverage-history", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/routes/coverage/coverage-history")>()),
    coverageHistory: history,
}));

const totals = { lines: 90, branches: 80, functions: 85 };

function Location() {
    return <div data-testid="path">{useLocation().pathname}</div>;
}

function renderAt(path: string) {
    return renderWithQueryClient(
        <MemoryRouter initialEntries={[path]}>
            <Location />
            <Routes>
                <Route path="/system" element={<SystemPage />} />
                <Route path="/system/coverage" element={<p>Coverage page</p>} />
                <Route path="/system/coverage/:year" element={<p>Coverage year page</p>} />
                <Route path="/coverage" element={<OldCoverageRedirect />} />
                <Route path="/coverage/:year" element={<OldCoverageRedirect />} />
            </Routes>
        </MemoryRouter>,
    );
}

function card(name: string) {
    return screen.getByRole("link", { name: new RegExp(`^${name}`) });
}

describe("SystemPage", () => {
    beforeEach(() => {
        history.splice(0, history.length, {
            week: "2026-W52",
            date: "2026-12-27T20:00:00.000Z",
            commit: "622b3cb",
            backend: totals,
            tests: { app: 800, extension: 200, backend: 353 },
        });
    });

    test("shows one card per part with its facts", async ({ worker }) => {
        worker.use(healthHandler(operational), systemHandler());
        renderAt("/system");

        expect(screen.getByRole("heading", { level: 1, name: "System" })).toHaveClass("sr-only");
        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByText("System")).toHaveAttribute("aria-current", "page");
        const sections = screen.getByRole("list", { name: "System sections" });
        expect(within(sections).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
            "/system/status",
            "/system/storage",
            "/system/backup",
            "/system/raspberry-pi",
            "/system/coverage",
            "/system/tests",
        ]);
        expect(await within(card("Status")).findByText("All systems operational")).toBeInTheDocument();
        expect(await within(card("Storage")).findByText("40 GB free of 64 GB")).toBeInTheDocument();
        expect(within(card("Backup")).getByText("3 hours ago")).toBeInTheDocument();
        expect(within(card("Raspberry Pi")).getByText("48.3 °C · Up 12 days, 5 hours")).toBeInTheDocument();
        expect(within(card("Coverage")).getByText("1 week")).toBeInTheDocument();
        expect(within(card("Tests")).getByText("1,353 tests")).toBeInTheDocument();
    });

    test("says on the Storage, Backup and Raspberry Pi cards in development that they need production", async ({ worker }) => {
        worker.use(healthHandler({ ...operational, commit: null }), systemHandler());
        renderAt("/system");

        expect(await within(card("Raspberry Pi")).findByText("Only in production")).toBeInTheDocument();
        expect(within(card("Storage")).getByText("Disk only in production")).toBeInTheDocument();
        expect(within(card("Backup")).getByText("Only in production")).toBeInTheDocument();
    });

    test("still opens the status while the database is down", async ({ worker }) => {
        worker.use(healthHandler(operational), systemFailureHandler());
        const { queryClient } = renderAt("/system");

        await waitFor(() => expect(queryClient.isFetching()).toBe(0));
        expect(card("Status")).toHaveAttribute("href", "/system/status");
        // Without the facts the cards stay without an info line instead of replacing the page.
        expect(card("Storage")).toHaveAccessibleName("Storage");
    });

    test("says when no tests were counted yet", async ({ worker }) => {
        history.splice(0, history.length);
        worker.use(healthHandler(operational), systemHandler());
        renderAt("/system");

        expect(within(card("Tests")).getByText("Not counted yet")).toBeInTheDocument();
        expect(within(card("Coverage")).getByText("0 weeks")).toBeInTheDocument();
    });
});

describe("OldCoverageRedirect", () => {
    test("sends the old coverage links to their place below System", async ({ worker }) => {
        worker.use(healthHandler(operational), systemHandler());
        renderAt("/coverage/2026");

        expect(await screen.findByText("Coverage year page")).toBeInTheDocument();
        expect(screen.getByTestId("path").textContent).toBe("/system/coverage/2026");
    });

    test("sends /coverage to the coverage page", async ({ worker }) => {
        worker.use(healthHandler(operational), systemHandler());
        renderAt("/coverage");

        expect(await screen.findByText("Coverage page")).toBeInTheDocument();
        expect(screen.getByTestId("path").textContent).toBe("/system/coverage");
    });
});
