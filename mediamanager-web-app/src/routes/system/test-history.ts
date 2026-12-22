import type { CoverageMeasurement, TestCounts } from "@/routes/coverage/coverage-history";

/** One week's test counts together with the week counted before, which its changes are compared with. */
export type TestWeek = {
    week: string;
    date: string;
    commit: string;
    tests: TestCounts;
    previous: TestCounts | undefined;
};

/** All tests of a week: app, extension and backend together. */
export function totalTests(tests: TestCounts): number {
    return tests.app + tests.extension + tests.backend;
}

/**
 * The weeks with counted tests, newest first, each with the week counted before. Weeks of the
 * history from before the tests were counted are left out.
 */
export function testWeeks(measurements: CoverageMeasurement[]): TestWeek[] {
    const weeks: TestWeek[] = [];
    let previous: TestCounts | undefined;
    for (const measurement of measurements) {
        if (!measurement.tests) {
            continue;
        }
        weeks.push({ week: measurement.week, date: measurement.date, commit: measurement.commit, tests: measurement.tests, previous });
        previous = measurement.tests;
    }
    return weeks.reverse();
}

/** The number of all tests in the latest counted week, or undefined before the first count. */
export function latestTestCount(measurements: CoverageMeasurement[]): number | undefined {
    const [latest] = testWeeks(measurements);
    if (!latest) {
        return undefined;
    }
    return totalTests(latest.tests);
}

const countFormat = new Intl.NumberFormat("en-US");

/** "1 test", "1,353 tests". */
export function testCountLabel(count: number): string {
    if (count === 1) {
        return "1 test";
    }
    return `${countFormat.format(count)} tests`;
}

/** "1,353". */
export function formatCount(count: number): string {
    return countFormat.format(count);
}
