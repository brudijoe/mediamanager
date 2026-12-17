import assert from "node:assert/strict";
import { test } from "node:test";
import { appendMeasurement, summaryMarkdown, totalsFromLcov, totalsFromVitestSummary } from "./coverage-totals.mjs";

test("reads the totals from Vitest's summary", () => {
    const summary = {
        total: {
            lines: { total: 300, covered: 247, pct: 82.333 },
            branches: { total: 100, covered: 70, pct: 70 },
            functions: { total: 50, covered: 41, pct: 82 },
        },
    };

    assert.deepEqual(totalsFromVitestSummary(summary), { lines: 82.33, branches: 70, functions: 82 });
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

test("adds a measurement at the end and keeps the old ones", () => {
    const old = { date: "2026-12-01T10:00:00.000Z" };
    const next = { date: "2026-12-17T10:00:00.000Z" };

    assert.deepEqual(appendMeasurement([old], next), [old, next]);
});

test("writes the totals as a table for the summary of a CI run", () => {
    const markdown = summaryMarkdown("frontend", { lines: 95.26, branches: 88.76, functions: 96.31 });

    assert.match(markdown, /^### Coverage frontend$/m);
    assert.match(markdown, /^\| 95.26 % \| 88.76 % \| 96.31 % \|$/m);
});
