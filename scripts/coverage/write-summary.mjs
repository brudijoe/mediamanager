// CI: adds the coverage totals of one package to the summary of the GitHub Actions run, so every
// run shows its numbers without a commit. Usage: node write-summary.mjs frontend|backend
import { appendFileSync, readFileSync } from "node:fs";
import { summaryMarkdown, totalsFromLcov, totalsFromVitestSummary } from "./coverage-totals.mjs";

// Paths from the repository root, so the script works from any working directory.
const root = new URL("../../", import.meta.url);

function readReport(path) {
    return readFileSync(new URL(path, root), "utf8");
}

const name = process.argv[2];
let totals;
if (name === "frontend") {
    totals = totalsFromVitestSummary(JSON.parse(readReport("mediamanager-web-app/coverage/coverage-summary.json")));
} else if (name === "backend") {
    totals = totalsFromLcov(readReport("mediamanager-backend/lcov.info"));
} else {
    throw new Error(`Unknown package "${name}", expected frontend or backend.`);
}

const markdown = summaryMarkdown(name, totals);
console.log(markdown);
// Outside GitHub Actions there is no summary file; the console output is enough there.
if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
}
