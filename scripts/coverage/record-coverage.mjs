// `npm run coverage`: measures the coverage of frontend and backend and saves the totals as this
// week's entry of the history that the /coverage page shows, so the weeks can be compared.
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { isoWeek, recordMeasurement, totalsFromLcov, totalsFromVitestSummary } from "./coverage-totals.mjs";

const HISTORY_FILE = "mediamanager-web-app/src/routes/coverage/coverage-history.json";

function run(command) {
    // inherit: the test output and the coverage tables stay visible in the terminal.
    execSync(command, { stdio: "inherit" });
}

function git(args) {
    return execSync(`git ${args}`, { encoding: "utf8" }).trim();
}

run("npm --prefix mediamanager-web-app run test:coverage");
run("npm --prefix mediamanager-backend run test:coverage");

const frontend = totalsFromVitestSummary(JSON.parse(readFileSync("mediamanager-web-app/coverage/coverage-summary.json", "utf8")));
const backend = totalsFromLcov(readFileSync("mediamanager-backend/lcov.info", "utf8"));

// Usually measured before committing, so the numbers belong to the changes on top of this commit.
// The history file does not count: a second run would otherwise always see "changes".
const commit = git("rev-parse --short HEAD");
const changed = git(`status --porcelain -- . ":(exclude)${HISTORY_FILE}"`).length > 0;

const now = new Date();
const measurement = { week: isoWeek(now), date: now.toISOString(), commit, uncommittedChanges: changed, frontend, backend };
const history = JSON.parse(readFileSync(HISTORY_FILE, "utf8"));
writeFileSync(HISTORY_FILE, `${JSON.stringify(recordMeasurement(history, measurement), null, 2)}\n`);

console.log(`\nCoverage saved as ${measurement.week} (lines / branches / functions):`);
console.log(`  Frontend: ${frontend.lines} % / ${frontend.branches} % / ${frontend.functions} %`);
console.log(`  Backend:  ${backend.lines} % / ${backend.branches} % / ${backend.functions} %`);
// One commit per change: the numbers travel with the code they were measured on.
if (changed) {
    console.log(`\nCommit ${HISTORY_FILE} together with your changes.`);
} else {
    console.log(`\nNo changes besides the history: commit ${HISTORY_FILE} on its own.`);
}
