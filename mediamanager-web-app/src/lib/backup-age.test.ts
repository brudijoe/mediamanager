import { describe, expect, it } from "vitest";
import { getBackupAge } from "./backup-age";

const now = new Date("2026-12-22T12:00:00.000Z");

function hoursAgo(hours: number): string {
    return new Date(now.getTime() - hours * 3_600_000).toISOString();
}

describe("getBackupAge", () => {
    it("is overdue after 2 days and long overdue after a week", () => {
        expect(getBackupAge(hoursAgo(3), now)).toBe("recent");
        expect(getBackupAge(hoursAgo(48), now)).toBe("recent");
        expect(getBackupAge(hoursAgo(49), now)).toBe("overdue");
        expect(getBackupAge(hoursAgo(7 * 24), now)).toBe("overdue");
        expect(getBackupAge(hoursAgo(7 * 24 + 1), now)).toBe("longOverdue");
    });

    it("is none before the first backup report", () => {
        expect(getBackupAge(null, now)).toBe("none");
    });
});
