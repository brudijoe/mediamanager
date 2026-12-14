import { describe, expect, test } from "vitest";

import { formatGermanDate, parseIsoDate, toIsoDate } from "./format-date";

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
