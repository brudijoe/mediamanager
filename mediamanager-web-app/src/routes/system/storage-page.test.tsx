import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { healthHandler, operational } from "@/testing/msw/health";
import { systemHandler, systemInfo, systemPendingHandler } from "@/testing/msw/system";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { StoragePage } from "./storage-page";

const MB = 1024 ** 2;
const GB = 1024 ** 3;

function renderPage() {
    return renderWithQueryClient(
        <MemoryRouter>
            <StoragePage />
        </MemoryRouter>,
    );
}

/** The value next to a label of a card. */
function valueOf(label: string) {
    return screen.getByText(label, { selector: "dt" }).nextElementSibling;
}

describe("StoragePage", () => {
    test("shows the disk, the pictures and the database", async ({ worker }) => {
        worker.use(healthHandler(operational), systemHandler());
        renderPage();

        expect(await screen.findByRole("heading", { level: 2, name: "Disk" })).toBeInTheDocument();
        expect(screen.getByRole("heading", { level: 1, name: "Storage" })).toHaveClass("sr-only");
        expect(valueOf("Free")).toHaveTextContent("40 GB (63 %)");
        expect(valueOf("Used")).toHaveTextContent("24 GB");
        expect(valueOf("Device")).toHaveTextContent("/dev/sda2 · USB drive");
        expect(valueOf("Filesystem")).toHaveTextContent("ext4");
        // The volume's folder on the Pi, not the one inside the container.
        expect(valueOf("Folder")).toHaveTextContent("/var/lib/docker/volumes/mediamanager-images/_data");
        expect(valueOf("Highlights")).toHaveTextContent("400 pictures · 100 MB");
        expect(valueOf("Members")).toHaveTextContent("120 pictures · 6 MB");
        expect(screen.getByText("video_highlights")).toBeInTheDocument();
        expect(screen.getByRole("note")).toHaveTextContent("Video thumbnails and album covers take no space on the Pi.");
        // Nothing is left behind, so there is no "Unused" row.
        expect(screen.queryByText("Unused")).not.toBeInTheDocument();
    });

    test("warns when the disk is nearly full and pictures are left behind", async ({ worker }) => {
        worker.use(healthHandler(operational), systemHandler({
            ...systemInfo,
            disk: { ...systemInfo.disk, totalBytes: 64 * GB, freeBytes: 4 * GB },
            pictures: { ...systemInfo.pictures, unused: { count: 3, bytes: 2 * MB } },
        }));
        renderPage();

        expect(await screen.findByText("4 GB (6 %)")).toHaveClass("text-destructive");
        expect(screen.getByText("3 pictures · 2 MB")).toHaveClass("text-warning");
    });

    test("shows a placeholder while loading", async ({ worker }) => {
        worker.use(healthHandler(operational), systemPendingHandler());
        renderPage();

        expect(screen.getByRole("status", { name: "Loading storage" })).toBeInTheDocument();
    });

    test("explains in development that the disk is only there in production, and still shows pictures and database", async ({ worker }) => {
        // Without a commit the backend does not run from the Docker image, so not on the Pi.
        worker.use(healthHandler({ ...operational, commit: null }), systemHandler());
        renderPage();

        expect(await screen.findByText("Only available in production.")).toBeInTheDocument();
        expect(screen.queryByText("Free", { selector: "dt" })).not.toBeInTheDocument();
        expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
        expect(valueOf("Members")).toHaveTextContent("120 pictures · 6 MB");
        expect(screen.getByText("video_highlights")).toBeInTheDocument();
    });

    test("names the backend's own folder when the volume's folder on the Pi is unknown", async ({ worker }) => {
        worker.use(healthHandler(operational), systemHandler({
            ...systemInfo,
            disk: { ...systemInfo.disk, filesystem: null, hostPath: null },
        }));
        renderPage();

        expect(await screen.findByText("/app/data/images")).toBeInTheDocument();
        expect(screen.queryByText("Filesystem")).not.toBeInTheDocument();
    });
});
