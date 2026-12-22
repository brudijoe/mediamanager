import { describe, expect, it } from "vitest";
import type { CoverageMeasurement } from "@/routes/coverage/coverage-history";
import { latestTestCount, testCountLabel, testWeeks } from "./test-history";

const totals = { lines: 90, branches: 80, functions: 85 };

function measurement(week: string, tests?: CoverageMeasurement["tests"]): CoverageMeasurement {
    return { week, date: "2026-12-20T20:00:00.000Z", commit: "622b3cb", backend: totals, tests };
}

describe("testWeeks", () => {
    it("lists the counted weeks newest first, each with the week counted before", () => {
        const history = [
            measurement("2026-W51"),
            measurement("2026-W52", { app: 800, extension: 200, backend: 300 }),
            measurement("2027-W01", { app: 810, extension: 200, backend: 299 }),
        ];

        const weeks = testWeeks(history);

        expect(weeks.map((week) => week.week)).toEqual(["2027-W01", "2026-W52"]);
        expect(weeks[0].previous).toEqual({ app: 800, extension: 200, backend: 300 });
        // The week before the first count is not compared with.
        expect(weeks[1].previous).toBeUndefined();
    });
});

describe("latestTestCount", () => {
    it("adds up the parts of the latest counted week", () => {
        expect(latestTestCount([measurement("2026-W52", { app: 800, extension: 200, backend: 353 })])).toBe(1353);
    });

    it("is undefined before the first count", () => {
        expect(latestTestCount([measurement("2026-W51")])).toBeUndefined();
    });
});

describe("testCountLabel", () => {
    it("separates the thousands", () => {
        expect(testCountLabel(1)).toBe("1 test");
        expect(testCountLabel(1353)).toBe("1,353 tests");
    });
});
