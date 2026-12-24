import type { CoverageTotals, CoverageWeek } from "./coverage-history";
import { NumberChange } from "@/components/common/number-change";
import { WeekRow, WeekTable, WeekTableCell } from "./week-table";

const metricLabels: Record<keyof CoverageTotals, string> = {
    lines: "Lines",
    branches: "Branches",
    functions: "Functions",
};

const metrics = Object.keys(metricLabels) as Array<keyof CoverageTotals>;

/**
 * Smaller changes are left out: two runs on the same code already differ by a few tenths (which
 * tests ran into a timeout, which branch a loop took), so such a change says nothing.
 */
const MIN_SHOWN_CHANGE = 0.5;

/** "+0.80" or "−0.80", nothing for a small change or when there is nothing to compare with. */
function Change({ current, previous }: { current: number; previous: number | undefined }) {
    if (previous === undefined) {
        return null;
    }
    // Rounded, so two numbers from the file never show a change like "+0.4999999".
    const change = Math.round((current - previous) * 100) / 100;
    if (Math.abs(change) < MIN_SHOWN_CHANGE) {
        return null;
    }
    return <NumberChange change={change} formatNumber={(value) => value.toFixed(2)} />;
}

/** "App", "Extension", "Backend" above the numbers, only while the cells are stacked. */
function PartLabel({ children }: { children: string }) {
    return <div className="font-medium sm:hidden">{children}</div>;
}

type TotalsCellProps = {
    label: string;
    totals: CoverageTotals | undefined;
    previous: CoverageTotals | undefined;
};

/** Lines, branches and functions of one part, each with its change since the week before. */
function TotalsCell({ label, totals, previous }: TotalsCellProps) {
    // Weeks before app and extension were measured apart have neither.
    if (!totals) {
        return (
            <WeekTableCell>
                <PartLabel>{label}</PartLabel>
                <span className="text-muted-foreground">Not measured</span>
            </WeekTableCell>
        );
    }
    return (
        <WeekTableCell>
            <PartLabel>{label}</PartLabel>
            <dl className="space-y-1">
                {metrics.map((metric) => (
                    // Stacked on a phone, the value sits at the right edge like on the other System pages.
                    <div key={metric} className="flex flex-wrap items-baseline justify-between gap-x-2 sm:justify-start">
                        <dt className="text-muted-foreground">{metricLabels[metric]}</dt>
                        {/* flex-wrap: in a narrow column the change moves below the value. */}
                        <dd className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
                            {totals[metric].toFixed(2)} %
                            <Change current={totals[metric]} previous={previous?.[metric]} />
                        </dd>
                    </div>
                ))}
            </dl>
        </WeekTableCell>
    );
}

type CoverageTableProps = {
    /** The weeks to show, newest first (`coverageWeeks`). */
    weeks: CoverageWeek[];
    /** Accessible name of the table, e.g. "Coverage 2026". */
    label: string;
};

/** One row per calendar week, newest first, so the latest numbers and their changes are on top. */
export function CoverageTable({ weeks, label }: CoverageTableProps) {
    return (
        <WeekTable label={label} columns={["App", "Extension", "Backend"]}>
            {weeks.map(({ measurement, previous }) => (
                <WeekRow key={measurement.week} week={measurement.week} date={measurement.date} commit={measurement.commit}>
                    <TotalsCell label="App" totals={measurement.app} previous={previous?.app} />
                    <TotalsCell label="Extension" totals={measurement.extension} previous={previous?.extension} />
                    <TotalsCell label="Backend" totals={measurement.backend} previous={previous?.backend} />
                </WeekRow>
            ))}
        </WeekTable>
    );
}
