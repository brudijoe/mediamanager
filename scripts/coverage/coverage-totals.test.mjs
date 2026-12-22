import assert from "node:assert/strict";
import { test } from "node:test";
import { isExtensionFile, isoWeek, recordMeasurement, summaryMarkdown, testCountFromTap, testCountsFromVitestReport, totalsFromLcov, totalsFromVitestSummary } from "./coverage-totals.mjs";

function fileSummary(lines, branches, functions) {
    return {
        lines: { total: lines[1], covered: lines[0] },
        branches: { total: branches[1], covered: branches[0] },
        functions: { total: functions[1], covered: functions[0] },
    };
}

test("reads the app and the extension apart from Vitest's summary", () => {
    const summary = {
        // The report's own total of both, which is not counted again.
        total: fileSummary([341, 400], [100, 120], [60, 70]),
        "/repo/mediamanager-web-app/src/lib/album.ts": fileSummary([200, 250], [60, 80], [31, 40]),
        "/repo/mediamanager-web-app/src/routes/coverage/coverage-page.tsx": fileSummary([47, 50], [10, 10], [10, 10]),
        "/repo/mediamanager-web-app/src/extension/lib/api.ts": fileSummary([94, 100], [30, 30], [19, 20]),
    };

    assert.deepEqual(totalsFromVitestSummary(summary), {
        // 247 of 300 lines, 70 of 90 branches, 41 of 50 functions.
        app: { lines: 82.33, branches: 77.78, functions: 82 },
        extension: { lines: 94, branches: 100, functions: 95 },
    });
});

test("knows the extension's files, also with Windows paths", () => {
    assert.equal(isExtensionFile("/repo/mediamanager-web-app/src/extension/ui/player.ts"), true);
    assert.equal(isExtensionFile("C:\\repo\\mediamanager-web-app\\src\\extension\\content.tsx"), true);
    assert.equal(isExtensionFile("/repo/mediamanager-web-app/src/lib/video-details.ts"), false);
});

test("adds up the lines, branches and functions of every file in an lcov report", () => {
    const lcov = [
        "SF:src/a.ts", "FNF:4", "FNH:3", "BRF:10", "BRH:5", "LF:100", "LH:90", "end_of_record",
        "SF:src/b.ts", "FNF:1", "FNH:1", "BRF:0", "BRH:0", "LF:50", "LH:30", "end_of_record",
    ].join("\r\n");

    // 120 of 150 lines, 5 of 10 branches, 4 of 5 functions.
    assert.deepEqual(totalsFromLcov(lcov), { lines: 80, branches: 50, functions: 80 });
});

test("counts nothing to cover as fully covered", () => {
    assert.deepEqual(totalsFromLcov("SF:src/a.ts\nLF:0\nLH:0\nend_of_record"), { lines: 100, branches: 100, functions: 100 });
});

test("names the ISO calendar week of a date", () => {
    assert.equal(isoWeek(new Date("2026-12-18T13:37:35.046Z")), "2026-W51");
    // Monday starts a new week.
    assert.equal(isoWeek(new Date("2026-12-14T00:00:00.000Z")), "2026-W51");
    assert.equal(isoWeek(new Date("2026-12-13T23:59:59.000Z")), "2026-W50");
});

test("counts the days around New Year to the week of the year that has its Thursday", () => {
    // Thursday 31.12.2026: the whole week from 28.12. to 03.01. is the last week of 2026.
    assert.equal(isoWeek(new Date("2027-01-03T12:00:00.000Z")), "2026-W53");
    assert.equal(isoWeek(new Date("2027-01-04T12:00:00.000Z")), "2027-W01");
    // Thursday 01.01.2026: 29.12.2025 already belongs to the first week of 2026.
    assert.equal(isoWeek(new Date("2025-12-29T12:00:00.000Z")), "2026-W01");
});

test("adds the measurement of a new week at the end and keeps the old weeks", () => {
    const old = { week: "2026-W50", date: "2026-12-10T10:00:00.000Z" };
    const next = { week: "2026-W51", date: "2026-12-17T10:00:00.000Z" };

    assert.deepEqual(recordMeasurement([old], next), [old, next]);
});

test("replaces the measurement of a week that was already measured", () => {
    const older = { week: "2026-W50", date: "2026-12-10T10:00:00.000Z" };
    const first = { week: "2026-W51", date: "2026-12-14T10:00:00.000Z" };
    const second = { week: "2026-W51", date: "2026-12-18T10:00:00.000Z" };

    assert.deepEqual(recordMeasurement([older, first], second), [older, second]);
});

test("writes the totals as a table for the summary of a CI run", () => {
    const markdown = summaryMarkdown("extension", { lines: 95.26, branches: 88.76, functions: 96.31 });

    assert.match(markdown, /^### Coverage extension$/m);
    assert.match(markdown, /^\| 95.26 % \| 88.76 % \| 96.31 % \|$/m);
});

test("counts the tests of the app and the extension apart from Vitest's JSON report", () => {
    const report = {
        testResults: [
            {
                name: "/repo/mediamanager-web-app/src/lib/album.test.ts",
                assertionResults: [{ status: "passed" }, { status: "passed" }, { status: "skipped" }],
            },
            {
                name: "/repo/mediamanager-web-app/src/extension/lib/api.test.ts",
                assertionResults: [{ status: "passed" }, { status: "failed" }, { status: "todo" }],
            },
        ],
    };

    assert.deepEqual(testCountsFromVitestReport(report), { app: 2, extension: 2 });
});

test("counts the tests that ran from the summary of a TAP report", () => {
    const tap = [
        "TAP version 13",
        "# Subtest: GET /system",
        "ok 1 - GET /system",
        "1..1",
        "# tests 7",
        "# suites 2",
        "# pass 6",
        "# fail 1",
        "# skipped 2",
        "# duration_ms 2738.6",
    ].join("\r\n");

    assert.equal(testCountFromTap(tap), 7);
});
