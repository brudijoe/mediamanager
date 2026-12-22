import { delay } from "msw";
import type { components } from "@/api/generated/openapi";
import { http } from "./http";

type SystemInfo = components["schemas"]["SystemInfo"];

const GB = 1024 ** 3;
const MB = 1024 ** 2;

/** A Pi with a 64 GB USB SSD, of which 40 GB are free. */
export const systemInfo: SystemInfo = {
    measuredAt: "2026-12-22T18:30:00.000Z",
    host: {
        uptimeSeconds: 12 * 24 * 3600 + 5 * 3600,
        cpuCount: 4,
        loadAverage: { oneMinute: 0.42, fiveMinutes: 0.3, fifteenMinutes: 0.25 },
        memory: { totalBytes: 8 * GB, availableBytes: 6 * GB },
        cpuTemperatureCelsius: 48.3,
    },
    disk: {
        totalBytes: 64 * GB,
        freeBytes: 40 * GB,
        folder: "/app/data/images",
        device: "/dev/sda2",
        filesystem: "ext4",
        hostPath: "/var/lib/docker/volumes/mediamanager-images/_data",
    },
    pictures: {
        members: { count: 120, bytes: 6 * MB },
        channels: { count: 30, bytes: 1 * MB },
        highlights: { count: 400, bytes: 100 * MB },
        unused: { count: 0, bytes: 0 },
    },
    database: {
        bytes: 24 * MB,
        tables: [
            { name: "videos", bytes: 8 * MB },
            { name: "video_highlights", bytes: 4 * MB },
        ],
    },
};

/** Answers GET /system with these facts. */
export function systemHandler(info: SystemInfo = systemInfo) {
    return http.get("/system", ({ response }) => response(200).json(info));
}

/** GET /system while the database is down. */
export function systemFailureHandler() {
    return http.get("/system", ({ response }) => response(503).json({ error: "The database is unavailable." }));
}

/** GET /system that never answers, for loading states. */
export function systemPendingHandler() {
    return http.get("/system", () => delay("infinite"));
}
