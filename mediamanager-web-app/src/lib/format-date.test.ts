import { describe, expect, test } from "vitest";

import { formatAge, formatGermanDate, parseIsoDate, toIsoDate } from "./format-date";

describe("formatGermanDate", () => {
    test("shows day, month and year", () => {
        expect(formatGermanDate("2026-12-24")).toBe("24.12.2026");
    });
});

describe("parseIsoDate / toIsoDate", () => {
    test("keeps the same calendar day in both directions", () => {
        const date = parseIsoDate("2026-01-05");

        expect(date.getFullYear()).toBe(2026);
        expect(date.getMonth()).toBe(0);
        expect(date.getDate()).toBe(5);
        expect(toIsoDate(date)).toBe("2026-01-05");
    });
});

describe("formatAge", () => {
    test("says how long ago, in whole units rounded down", () => {
        const now = new Date("2026-12-22T12:00:00.000Z");
        expect(formatAge(new Date("2026-12-22T09:00:00.000Z"), now)).toBe("3 hours ago");
        // 47 hours are not yet 2 days.
        expect(formatAge(new Date("2026-12-20T13:00:00.000Z"), now)).toBe("1 day ago");
        expect(formatAge(new Date("2026-12-20T11:00:00.000Z"), now)).toBe("2 days ago");
    });
});
