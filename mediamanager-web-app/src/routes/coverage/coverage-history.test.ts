import { describe, expect, it } from "vitest";
import { coverageWeeks, groupWeeksByYear, weekNumber, weekYear, type CoverageMeasurement } from "./coverage-history";

const totals = { lines: 90, branches: 80, functions: 85 };

function measurement(week: string): CoverageMeasurement {
    return { week, date: "2026-12-18T10:00:00.000Z", commit: "622b3cb", uncommittedChanges: false, frontend: totals, backend: totals };
}

describe("coverage weeks", () => {
    it("reads year and number of an ISO week", () => {
        expect(weekYear("2026-W53")).toBe(2026);
        expect(weekNumber("2026-W53")).toBe(53);
        expect(weekNumber("2027-W01")).toBe(1);
    });

    it("groups the weeks by year, newest first, and compares a new year's first week with the year before", () => {
        const groups = groupWeeksByYear(coverageWeeks([measurement("2026-W51"), measurement("2026-W53"), measurement("2027-W01")]));

        expect(groups.map((group) => group.year)).toEqual([2027, 2026]);
        expect(groups[1].weeks.map((week) => week.measurement.week)).toEqual(["2026-W53", "2026-W51"]);
        expect(groups[0].weeks[0].previous?.week).toBe("2026-W53");
    });
});
