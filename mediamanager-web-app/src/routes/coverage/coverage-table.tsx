import { cn } from "cn";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { weekNumber, type CoverageTotals, type CoverageWeek } from "./coverage-history";

const metricLabels: Record<keyof CoverageTotals, string> = {
    lines: "Lines",
    branches: "Branches",
    functions: "Functions",
};

const metrics = Object.keys(metricLabels) as Array<keyof CoverageTotals>;

const dateFormat = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

/**
 * Smaller changes are left out: two runs on the same code already differ by a few tenths (which
 * tests ran into a timeout, which branch a loop took), so such a change says nothing.
 */
const MIN_SHOWN_CHANGE = 0.5;

/** "+0.80" in green, "−0.80" in red, nothing for a small change or when there is nothing to compare with. */
function Change({ current, previous }: { current: number; previous: number | undefined }) {
    if (previous === undefined) {
        return null;
    }
    // Rounded, so two numbers from the file never show a change like "+0.4999999".
    const change = Math.round((current - previous) * 100) / 100;
    if (Math.abs(change) < MIN_SHOWN_CHANGE) {
        return null;
    }
    let text = `−${Math.abs(change).toFixed(2)}`;
    if (change > 0) {
        text = `+${change.toFixed(2)}`;
    }
    return <span className={cn("text-sm", change > 0 ? "text-success" : "text-destructive")}>{text}</span>;
}

/**
 * Below `sm:` the table is shown as a stack: each week's cells lie below each other instead of in
 * columns, which do not fit a phone. Its header row is hidden there, so every cell names its part.
 */
const stackedCellClassName = "block align-top whitespace-normal sm:table-cell";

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
            <TableCell className={stackedCellClassName}>
                <PartLabel>{label}</PartLabel>
                <span className="text-muted-foreground">Not measured</span>
            </TableCell>
        );
    }
    return (
        // whitespace-normal (in the class name): the table cells of shadcn do not wrap.
        <TableCell className={stackedCellClassName}>
            <PartLabel>{label}</PartLabel>
            <dl className="space-y-1">
                {metrics.map((metric) => (
                    <div key={metric} className="flex flex-wrap items-baseline gap-x-2">
                        <dt className="text-muted-foreground">{metricLabels[metric]}</dt>
                        {/* flex-wrap: on the smallest phone the change moves below the value. */}
                        <dd className="flex flex-wrap items-baseline gap-x-2">
                            {totals[metric].toFixed(2)} %
                            <Change current={totals[metric]} previous={previous?.[metric]} />
                        </dd>
                    </div>
                ))}
            </dl>
        </TableCell>
    );
}

type CoverageTableProps = {
    /** The weeks to show, newest first (`coverageWeeks`). */
    weeks: CoverageWeek[];
    /** Accessible name of the table, e.g. "Coverage 2026". */
    label: string;
};

/**
 * One row per calendar week, newest first, so the latest numbers and their changes are on top.
 * Four columns do not fit a phone, so below `sm:` a week shows its parts below each other.
 */
export function CoverageTable({ weeks, label }: CoverageTableProps) {
    return (
        <Table aria-label={label} className="block sm:table">
            <TableHeader className="hidden sm:table-header-group">
                <TableRow>
                    <TableHead>Week</TableHead>
                    <TableHead>App</TableHead>
                    <TableHead>Extension</TableHead>
                    <TableHead>Backend</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody className="block sm:table-row-group">
                {weeks.map(({ measurement, previous }) => (
                    <TableRow key={measurement.week} className="block sm:table-row">
                        <TableCell className={stackedCellClassName}>
                            <div>Week {weekNumber(measurement.week)}</div>
                            {/* The day of the last run in that week, which also tells the year. */}
                            <div className="text-sm text-muted-foreground">{dateFormat.format(new Date(measurement.date))}</div>
                            <div className="text-sm text-muted-foreground">{measurement.commit}</div>
                        </TableCell>
                        <TotalsCell label="App" totals={measurement.app} previous={previous?.app} />
                        <TotalsCell label="Extension" totals={measurement.extension} previous={previous?.extension} />
                        <TotalsCell label="Backend" totals={measurement.backend} previous={previous?.backend} />
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}
