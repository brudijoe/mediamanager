import { screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { healthHandler, operational } from "@/testing/msw/health";
import { systemHandler, systemInfo, systemPendingHandler } from "@/testing/msw/system";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { RaspberryPiPage } from "./raspberry-pi-page";

function renderPage() {
    return renderWithQueryClient(
        <MemoryRouter>
            <RaspberryPiPage />
        </MemoryRouter>,
    );
}

function valueOf(label: string) {
    return screen.getByText(label, { selector: "dt" }).nextElementSibling;
}

describe("RaspberryPiPage", () => {
    test("shows temperature, memory, load and uptime", async ({ worker }) => {
        worker.use(healthHandler(operational), systemHandler());
        renderPage();

        expect(await screen.findByText("48.3 °C")).toHaveClass("text-success");
        expect(screen.getByRole("heading", { level: 1, name: "Raspberry Pi" })).toHaveClass("sr-only");
        expect(valueOf("Memory")).toHaveTextContent("6 GB free of 8 GB");
        expect(valueOf("Load")).toHaveTextContent("0.42 · 0.30 · 0.25 (1, 5, 15 min)");
        expect(valueOf("Cores")).toHaveTextContent("4");
        expect(valueOf("Uptime")).toHaveTextContent("12 days, 5 hours");
    });

    test("warns when the Pi runs hot", async ({ worker }) => {
        worker.use(healthHandler(operational), systemHandler({ ...systemInfo, host: { ...systemInfo.host, cpuTemperatureCelsius: 82 } }));
        renderPage();

        expect(await screen.findByText("82.0 °C")).toHaveClass("text-destructive");
    });

    test("says when the temperature cannot be read", async ({ worker }) => {
        worker.use(healthHandler(operational), systemHandler({ ...systemInfo, host: { ...systemInfo.host, cpuTemperatureCelsius: null } }));
        renderPage();

        expect(await screen.findByText("Not available")).toBeInTheDocument();
    });

    test("explains in development that the facts are only there in production, instead of showing the PC's", async ({ worker }) => {
        // Without a commit the backend does not run from the Docker image, so not on the Pi.
        worker.use(healthHandler({ ...operational, commit: null }), systemHandler());
        const { queryClient } = renderPage();

        expect(await screen.findByRole("note")).toHaveTextContent("Only available in production.");
        await waitFor(() => expect(queryClient.isFetching()).toBe(0));
        expect(screen.queryByText("Memory", { selector: "dt" })).not.toBeInTheDocument();
    });

    test("shows a placeholder while loading", async ({ worker }) => {
        worker.use(healthHandler(operational), systemPendingHandler());
        renderPage();

        expect(screen.getByRole("status", { name: "Loading the Raspberry Pi" })).toBeInTheDocument();
    });
});
