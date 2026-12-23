// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { page } from "vitest/browser";
import { afterEach, describe, expect } from "vitest";
import { pageContainerClassName } from "@/components/layout/page-container";
import { healthHandler, operational } from "@/testing/msw/health";
import { systemHandler, systemInfo } from "@/testing/msw/system";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { BackupPage } from "./backup-page";
import { RaspberryPiPage } from "./raspberry-pi-page";
import { StoragePage } from "./storage-page";
import { SystemPage } from "./system-page";
import { SystemStatusPage } from "./system-status-page";
import { testWeeks } from "./test-history";
import { TestsTable } from "./tests-table";

const totals = { lines: 90, branches: 80, functions: 85 };

// The longest table name of schema.ts and the widest picture line.
const wideSystemInfo = {
    ...systemInfo,
    pictures: { ...systemInfo.pictures, unused: { count: 1234, bytes: 999 * 1024 ** 2 } },
    database: { bytes: 24 * 1024 ** 2, tables: [{ name: "video_highlight_members", bytes: 1023 * 1024 }] },
};

function renderInPage(content: React.ReactNode) {
    return renderWithQueryClient(
        <MemoryRouter>
            <div className={pageContainerClassName}>{content}</div>
        </MemoryRouter>,
    );
}

describe("System pages layout", () => {
    afterEach(async () => {
        await page.viewport(414, 896);
    });

    test.for([432, 1920])("keeps the word System in its place when a page below it opens at %i px", async (width, { worker }) => {
        worker.use(healthHandler(operational), systemHandler());
        await page.viewport(width, 900);

        const overview = renderInPage(<SystemPage />);
        const systemWord = () => screen.getByText("System", { selector: "nav *" }).getBoundingClientRect();
        const before = systemWord();
        overview.unmount();
        renderInPage(<SystemStatusPage />);

        const after = systemWord();
        expect([after.left, after.top, after.width, after.height]).toEqual([before.left, before.top, before.width, before.height]);
    });

    test.for([320, 432, 1920])("fits the storage page at %i px", async (width, { worker }) => {
        worker.use(healthHandler(operational), systemHandler(wideSystemInfo));
        await page.viewport(width, 900);
        renderInPage(<StoragePage />);

        await screen.findByText("video_highlight_members");
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
        // One card below the other on every screen, so the long database list leaves no empty cards beside it.
        const disk = screen.getByRole("heading", { name: "Disk" }).getBoundingClientRect();
        const pictures = screen.getByRole("heading", { name: "Pictures" }).getBoundingClientRect();
        const database = screen.getByRole("heading", { name: "Database" }).getBoundingClientRect();
        expect(pictures.top).toBeGreaterThan(disk.bottom);
        expect(database.top).toBeGreaterThan(pictures.bottom);
        expect(database.left).toBe(disk.left);
        // All values of a card end at the same line, whatever the length of their labels.
        // The last "Total" is the database's, next to its tables.
        for (const [shortLabel, longLabel] of [["Free", "Device"], ["Total", "video_highlight_members"]]) {
            const short = screen.getAllByText(shortLabel, { selector: "dt" }).at(-1)!.nextElementSibling!.getBoundingClientRect();
            const long = screen.getByText(longLabel, { selector: "dt" }).nextElementSibling!.getBoundingClientRect();
            expect(short.right).toBe(long.right);
        }
    });

    test.for([320, 1920])("fits the Raspberry Pi page at %i px", async (width, { worker }) => {
        worker.use(healthHandler(operational), systemHandler());
        await page.viewport(width, 900);
        renderInPage(<RaspberryPiPage />);

        await screen.findByText("48.3 °C");
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    // The pages use one design: a card as wide as the page, labels left, values right.
    test.for([320, 432, 1920])("shows status, backup and Raspberry Pi in the same wide card at %i px", async (width, { worker }) => {
        worker.use(systemHandler(), healthHandler(operational));
        await page.viewport(width, 900);
        const pages = [
            { content: <SystemStatusPage />, label: "Version" },
            { content: <BackupPage />, label: "Finished" },
            { content: <RaspberryPiPage />, label: "Uptime" },
        ];

        for (const { content, label } of pages) {
            const { unmount } = renderInPage(content);
            const term = await screen.findByText(label, { selector: "dt" });
            const breadcrumb = screen.getByRole("navigation").getBoundingClientRect();
            const card = term.closest('[data-slot="card"]')!.getBoundingClientRect();
            const value = term.nextElementSibling!.getBoundingClientRect();

            expect(card.width).toBe(breadcrumb.width);
            // The card's padding and the row's padding: 8px each.
            expect(term.getBoundingClientRect().left - card.left).toBeCloseTo(16, 0);
            expect(card.right - value.right).toBeCloseTo(16, 0);
            expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
            unmount();
        }
    });

    test.for([320, 1920])("fits the tests table at %i px", async (width) => {
        await page.viewport(width, 900);
        const weeks = testWeeks([
            { week: "2026-W52", date: "2026-12-27T20:00:00.000Z", commit: "622b3cb", backend: totals, tests: { app: 1000, extension: 1000, backend: 1000 } },
            { week: "2027-W01", date: "2027-01-03T20:00:00.000Z", commit: "7c1d2e3", backend: totals, tests: { app: 1999, extension: 1, backend: 1999 } },
        ]);
        renderInPage(<TestsTable weeks={weeks} />);

        expect(screen.getByRole("table", { name: "Tests" })).toBeVisible();
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });
});
