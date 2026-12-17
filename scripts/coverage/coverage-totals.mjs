// Turns the coverage reports of both packages into the totals that `coverage-history.json` keeps.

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

/** Totals from Vitest's `coverage-summary.json` (frontend). */
export function totalsFromVitestSummary(summary) {
    return {
        lines: round(summary.total.lines.pct),
        branches: round(summary.total.branches.pct),
        functions: round(summary.total.functions.pct),
    };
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

/** The history with one more measurement at the end (oldest first, like a log). */
export function appendMeasurement(history, measurement) {
    return [...history, measurement];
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
