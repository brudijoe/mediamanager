// Turns the coverage reports of both packages into the totals that `coverage-history.json` keeps:
// the web app's report gives the app and the Chrome extension apart, the backend's report the backend.

/** Rounds to two decimals, so the history file stays short and readable. */
function round(value) {
    return Math.round(value * 100) / 100;
}

/** Percentage of covered items; 100 when there is nothing to cover, like the coverage tools do. */
function percent(covered, total) {
    if (total === 0) {
        return 100;
    }
    return round((covered / total) * 100);
}

/** True for a file of the Chrome extension, e.g. ".../mediamanager-web-app/src/extension/lib/api.ts". */
export function isExtensionFile(file) {
    return file.replaceAll("\\", "/").includes("/src/extension/");
}

/** Lines, branches and functions of these files of a Vitest summary, added up. */
function addUpFiles(fileSummaries) {
    const sums = { lines: [0, 0], branches: [0, 0], functions: [0, 0] };
    for (const file of fileSummaries) {
        for (const metric of Object.keys(sums)) {
            sums[metric][0] += file[metric].covered;
            sums[metric][1] += file[metric].total;
        }
    }
    return {
        lines: percent(...sums.lines),
        branches: percent(...sums.branches),
        functions: percent(...sums.functions),
    };
}

/**
 * The app's and the extension's totals from Vitest's `coverage-summary.json` (web app). Both are
 * built from the same package and measured in one run; the report lists every file, so they are
 * added up apart. Together they make the report's "total".
 */
export function totalsFromVitestSummary(summary) {
    const app = [];
    const extension = [];
    for (const [file, fileSummary] of Object.entries(summary)) {
        if (file === "total") {
            continue;
        }
        if (isExtensionFile(file)) {
            extension.push(fileSummary);
        } else {
            app.push(fileSummary);
        }
    }
    return { app: addUpFiles(app), extension: addUpFiles(extension) };
}

/**
 * Totals from an lcov report (backend, written by Node's test runner). Each file lists how many
 * lines (LF/LH), branches (BRF/BRH) and functions (FNF/FNH) it has and how many ran; the totals
 * add them up over all files, like the "all files" row of the coverage table.
 */
export function totalsFromLcov(lcov) {
    const sums = { LF: 0, LH: 0, BRF: 0, BRH: 0, FNF: 0, FNH: 0 };
    for (const line of lcov.split(/\r?\n/)) {
        const match = /^(LF|LH|BRF|BRH|FNF|FNH):(\d+)$/.exec(line.trim());
        if (match) {
            sums[match[1]] += Number(match[2]);
        }
    }
    return {
        lines: percent(sums.LH, sums.LF),
        branches: percent(sums.BRH, sums.BRF),
        functions: percent(sums.FNH, sums.FNF),
    };
}

/**
 * The ISO calendar week of a date, e.g. "2026-W51". Weeks start on Monday, and week 1 is the week
 * with the year's first Thursday, so a few days around New Year belong to the other year's week
 * (28.12.2026 to 03.01.2027 is "2026-W53"). Counted in UTC, like the measurement's timestamp.
 */
export function isoWeek(date) {
    const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    // Monday = 1 … Sunday = 7.
    const weekday = day.getUTCDay() || 7;
    // The Thursday of the same week decides the year and the week number.
    day.setUTCDate(day.getUTCDate() + 4 - weekday);
    const year = day.getUTCFullYear();
    const firstDayOfYear = Date.UTC(year, 0, 1);
    const week = Math.floor((day.getTime() - firstDayOfYear) / 86_400_000 / 7) + 1;
    return `${year}-W${String(week).padStart(2, "0")}`;
}

/**
 * The history with the new measurement as its last entry (oldest first). The history keeps one
 * measurement per week: a run in a week that was already measured replaces that week's numbers,
 * because single runs differ only by a few hundredths.
 */
export function recordMeasurement(history, measurement) {
    const otherWeeks = history.filter((entry) => entry.week !== measurement.week);
    return [...otherWeeks, measurement];
}

/** A Markdown table of the totals for the summary of a GitHub Actions run. */
export function summaryMarkdown(name, totals) {
    return [
        `### Coverage ${name}`,
        "",
        "| Lines | Branches | Functions |",
        "| --- | --- | --- |",
        `| ${totals.lines} % | ${totals.branches} % | ${totals.functions} % |`,
        "",
    ].join("\n");
}
