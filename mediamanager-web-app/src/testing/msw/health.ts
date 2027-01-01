import { subDays } from "date-fns";
import { HttpResponse, delay } from "msw";
import { createOpenApiHttp } from "openapi-msw";
import type { components, paths } from "@/api/generated/openapi";

type Health = components["schemas"]["Health"];

// The app calls /health without the /api prefix, so it needs its own `http`.
const http = createOpenApiHttp<paths>();

export const operational: Health = {
    status: "operational",
    checks: { api: "ok", database: "ok" },
    timestamp: "2026-10-31T12:00:00.000Z",
    commit: "928437d5b0c1e2f3a4b5c6d7e8f9a0b1c2d3e4f5",
    // Three hours before the check.
    lastBackupAt: "2026-10-31T09:00:00.000Z",
};

export const degraded: Health = {
    status: "degraded",
    checks: { api: "ok", database: "error" },
    timestamp: "2026-10-31T12:00:00.000Z",
    commit: "928437d5b0c1e2f3a4b5c6d7e8f9a0b1c2d3e4f5",
    // The backend cannot read it while the database is down.
    lastBackupAt: null,
};

/**
 * All systems online, but the last backup is this many days old. Checked in December, far from a
 * switch to or from summer time: across one, date-fns counts calendar days, so 8 × 24 hours
 * would read "7 days ago".
 */
export function operationalWithBackupDaysAgo(days: number): Health {
    const timestamp = new Date("2026-12-22T12:00:00.000Z");
    return {
        ...operational,
        timestamp: timestamp.toISOString(),
        lastBackupAt: subDays(timestamp, days).toISOString(),
    };
}

/** A health check that fails without an answer, e.g. a proxy error. */
export function healthFailureHandler() {
    return http.get("/health", () => new HttpResponse(null, { status: 500 }));
}

/** A health check that never answers, e.g. while the app checks again. */
export function healthPendingHandler() {
    return http.get("/health", () => delay("infinite"));
}

/** Answers the health check; like the backend, with 503 while something is offline. */
export function healthHandler(health: Health) {
    return http.get("/health", ({ response }) => {
        if (health.status === "operational") {
            return response(200).json(health);
        }
        return response(503).json(health);
    });
}
