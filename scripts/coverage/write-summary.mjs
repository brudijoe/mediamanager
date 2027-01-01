// CI: adds the coverage totals of one package to the summary of the GitHub Actions run, so every
// run shows its numbers without a commit. Usage: node write-summary.mjs frontend|backend
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { summaryMarkdown, totalsFromLcov, totalsFromVitestSummary } from "./coverage-totals.mjs";

// Paths from the repository root, so the script works from any working directory.
const root = new URL("../../", import.meta.url);

function readReport(path) {
    return readFileSync(new URL(path, root), "utf8");
}

const name = process.argv[2];

// Vitest writes no report when a test failed. That failure is the error to read; a second
// one from here ("no such file") would only hide it.
const reportPath = {
    frontend: "mediamanager-web-app/coverage/coverage-summary.json",
    backend: "mediamanager-backend/lcov.info",
}[name];
if (reportPath && !existsSync(new URL(reportPath, root))) {
    console.log(`No coverage report for the ${name}: the tests failed before it was written.`);
    process.exit(0);
}

let markdown;
if (name === "frontend") {
    // The web app's report holds the app and the extension; they are shown apart, like on /system/coverage.
    const { app, extension } = totalsFromVitestSummary(JSON.parse(readReport("mediamanager-web-app/coverage/coverage-summary.json")));
    markdown = `${summaryMarkdown("app", app)}\n${summaryMarkdown("extension", extension)}`;
} else if (name === "backend") {
    markdown = summaryMarkdown("backend", totalsFromLcov(readReport("mediamanager-backend/lcov.info")));
} else {
    throw new Error(`Unknown package "${name}", expected frontend or backend.`);
}

console.log(markdown);
// Outside GitHub Actions there is no summary file; the console output is enough there.
if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
}
