import { COVERAGE_PATH } from "@/routes/system/system-paths";
import history from "./coverage-history.json";

/** Covered share in percent, e.g. 82.33. */
export type CoverageTotals = {
    lines: number;
    branches: number;
    functions: number;
};

/**
 * The coverage of one calendar week, saved by the weekly workflow coverage-history.yml. A second
 * run in the same week replaces it.
 */
export type CoverageMeasurement = {
    /** The ISO calendar week, e.g. "2026-W51". */
    week: string;
    /** When it was measured, as an ISO timestamp. */
    date: string;
    /** The commit of main that was measured, e.g. "6b5f40f". */
    commit: string;
    /** The web app without the extension. Missing in weeks measured before the two were apart (2026-W51). */
    app?: CoverageTotals;
    /** The Chrome extension (src/extension/). Missing in weeks measured before the two were apart. */
    extension?: CoverageTotals;
    backend: CoverageTotals;
    /** How many tests ran in each part. Missing in weeks before they were counted (2026-W52). */
    tests?: TestCounts;
};

/** How many tests ran, per part, e.g. { app: 812, extension: 240, backend: 301 }. */
export type TestCounts = {
    app: number;
    extension: number;
    backend: number;
};

/** One week of the history together with the week before it, which its changes are compared with. */
export type CoverageWeek = {
    measurement: CoverageMeasurement;
    /** The week measured before, undefined for the first week. */
    previous: CoverageMeasurement | undefined;
};

/** All weeks, oldest first. Built into the app, so the deployed page shows the history of its build. */
export const coverageHistory: CoverageMeasurement[] = history;

/** The year of an ISO week, e.g. 2026 for "2026-W53" (which ends on 03.01.2027). */
export function weekYear(week: string): number {
    return Number(week.slice(0, 4));
}

/** The number of an ISO week, e.g. 51 for "2026-W51". */
export function weekNumber(week: string): number {
    return Number(week.slice(6));
}

/**
 * The weeks newest first, each with the week before it. Computed over the whole history, so the
 * first week of a year is still compared with the last week of the year before.
 */
export function coverageWeeks(measurements: CoverageMeasurement[]): CoverageWeek[] {
    return measurements
        .map((measurement, index) => ({ measurement, previous: measurements[index - 1] }))
        .reverse();
}

/** The years with measurements, newest first, each with its weeks (newest first). */
export function groupWeeksByYear(weeks: CoverageWeek[]): Array<{ year: number; weeks: CoverageWeek[] }> {
    const groups: Array<{ year: number; weeks: CoverageWeek[] }> = [];
    for (const week of weeks) {
        const year = weekYear(week.measurement.week);
        const group = groups.find((existing) => existing.year === year);
        if (group) {
            group.weeks.push(week);
        } else {
            groups.push({ year, weeks: [week] });
        }
    }
    return groups;
}

/** "1 week", "3 weeks". */
export function weekCountLabel(count: number): string {
    if (count === 1) {
        return "1 week";
    }
    return `${count} weeks`;
}

/** "/system/coverage/2026": the page with the weeks of one year. */
export function coverageYearPath(year: number): string {
    return `${COVERAGE_PATH}/${year}`;
}
