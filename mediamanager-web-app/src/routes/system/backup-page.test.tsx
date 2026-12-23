import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { degraded, healthHandler, healthPendingHandler, operational, operationalWithBackupDaysAgo } from "@/testing/msw/health";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { BackupPage } from "./backup-page";

function renderPage() {
    return renderWithQueryClient(
        <MemoryRouter>
            <BackupPage />
        </MemoryRouter>,
    );
}

function valueOf(label: string) {
    return screen.getByText(label, { selector: "dt" }).nextElementSibling;
}

describe("BackupPage", () => {
    test("shows when the last backup reached the PC", async ({ worker }) => {
        worker.use(healthHandler(operational));
        renderPage();

        expect(await screen.findByText("3 hours ago")).toHaveClass("text-success");
        expect(screen.getByRole("heading", { level: 1, name: "Backup" })).toHaveClass("sr-only");
        // The fixture's backup finished at 09:00 UTC; the page shows the browser's local time.
        expect(valueOf("Finished")).toHaveTextContent("31.10.2026");
    });

    test("turns amber after 2 days", async ({ worker }) => {
        worker.use(healthHandler(operationalWithBackupDaysAgo(3)));
        renderPage();

        expect(await screen.findByText("3 days ago")).toHaveClass("text-warning");
    });

    test("turns red after a week", async ({ worker }) => {
        worker.use(healthHandler(operationalWithBackupDaysAgo(8)));
        renderPage();

        expect(await screen.findByText("8 days ago")).toHaveClass("text-destructive");
    });

    test("says how to set it up before the first backup report", async ({ worker }) => {
        worker.use(healthHandler({ ...operational, lastBackupAt: null }));
        renderPage();

        expect(await screen.findByText("None yet")).toHaveClass("text-destructive");
        expect(screen.getByRole("note")).toHaveTextContent("Set MEDIAMANAGER_URL");
    });

    test("cannot tell while the database is down", async ({ worker }) => {
        worker.use(healthHandler(degraded));
        renderPage();

        expect(await screen.findByText("Unknown while the backend or the database is offline")).toBeInTheDocument();
    });

    test("shows a placeholder while loading", async ({ worker }) => {
        worker.use(healthPendingHandler());
        renderPage();

        expect(screen.getByRole("status", { name: "Loading the backup" })).toBeInTheDocument();
    });
});
