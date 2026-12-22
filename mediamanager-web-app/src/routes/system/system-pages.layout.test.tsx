// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { page } from "vitest/browser";
import { afterEach, describe, expect } from "vitest";
import { pageContainerClassName } from "@/components/layout/page-container";
import { systemHandler, systemInfo } from "@/testing/msw/system";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { RaspberryPiPage } from "./raspberry-pi-page";
import { StoragePage } from "./storage-page";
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

    test.for([320, 432, 1920])("fits the storage page at %i px", async (width, { worker }) => {
        worker.use(systemHandler(wideSystemInfo));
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
        // All values of a card start at the same line, also below the longer labels.
        // The last "Total" is the database's, next to its tables.
        for (const [shortLabel, longLabel] of [["Free", "Device"], ["Total", "video_highlight_members"]]) {
            const short = screen.getAllByText(shortLabel, { selector: "dt" }).at(-1)!.nextElementSibling!.getBoundingClientRect();
            const long = screen.getByText(longLabel, { selector: "dt" }).nextElementSibling!.getBoundingClientRect();
            expect(short.left).toBe(long.left);
        }
    });

    test.for([320, 1920])("fits the Raspberry Pi page at %i px", async (width, { worker }) => {
        worker.use(systemHandler());
        await page.viewport(width, 900);
        renderInPage(<RaspberryPiPage />);

        await screen.findByText("48.3 °C");
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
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
