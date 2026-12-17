import history from "./coverage-history.json";

/** Covered share in percent, e.g. 82.33. */
export type CoverageTotals = {
    lines: number;
    branches: number;
    functions: number;
};

/** One run of `npm run coverage` (repository root), which appends it to coverage-history.json. */
export type CoverageMeasurement = {
    /** When it was measured, as an ISO timestamp. */
    date: string;
    /** The commit the measurement was taken on, e.g. "6b5f40f". */
    commit: string;
    /**
     * True when the working tree had changes on top of that commit (the history file itself does
     * not count). Such a measurement is committed together with the changes, so it belongs to the
     * next commit.
     */
    uncommittedChanges: boolean;
    frontend: CoverageTotals;
    backend: CoverageTotals;
};

/** All measurements, oldest first. Built into the app, so the deployed page shows the history of its build. */
export const coverageHistory: CoverageMeasurement[] = history;
