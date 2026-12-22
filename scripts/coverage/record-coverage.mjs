// coverage-history.yml (once a week): saves the totals of both coverage reports and the number of
// tests as this week's entry of the history that the System page shows, so the weeks can be compared.
// Usage: node record-coverage.mjs <commit>, after CI has written both reports.
import { readFileSync, writeFileSync } from "node:fs";
import { isoWeek, recordMeasurement, testCountFromTap, testCountsFromVitestReport, totalsFromLcov, totalsFromVitestSummary } from "./coverage-totals.mjs";

// Paths from the repository root, so the script works from any working directory.
const root = new URL("../../", import.meta.url);
const HISTORY_FILE = new URL("mediamanager-web-app/src/routes/coverage/coverage-history.json", root);

function readReport(path) {
    return readFileSync(new URL(path, root), "utf8");
}

const commit = process.argv[2];
if (!commit) {
    throw new Error("Pass the measured commit, e.g. node record-coverage.mjs 6b5f40f");
}

const { app, extension } = totalsFromVitestSummary(JSON.parse(readReport("mediamanager-web-app/coverage/coverage-summary.json")));
const backend = totalsFromLcov(readReport("mediamanager-backend/lcov.info"));

const testCounts = testCountsFromVitestReport(JSON.parse(readReport("mediamanager-web-app/coverage/test-results.json")));
const tests = { ...testCounts, backend: testCountFromTap(readReport("mediamanager-backend/test-results.tap")) };

const now = new Date();
const measurement = { week: isoWeek(now), date: now.toISOString(), commit, app, extension, backend, tests };
const history = JSON.parse(readFileSync(HISTORY_FILE, "utf8"));
writeFileSync(HISTORY_FILE, `${JSON.stringify(recordMeasurement(history, measurement), null, 2)}\n`);

console.log(`Coverage of ${commit} saved as ${measurement.week} (lines / branches / functions):`);
console.log(`  App:       ${app.lines} % / ${app.branches} % / ${app.functions} %`);
console.log(`  Extension: ${extension.lines} % / ${extension.branches} % / ${extension.functions} %`);
console.log(`  Backend:   ${backend.lines} % / ${backend.branches} % / ${backend.functions} %`);
console.log(`Tests: app ${tests.app}, extension ${tests.extension}, backend ${tests.backend}`);
