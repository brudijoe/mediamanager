import { cn } from "cn";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CoverageMeasurement, CoverageTotals } from "./coverage-history";

const metricLabels: Record<keyof CoverageTotals, string> = {
    lines: "Lines",
    branches: "Branches",
    functions: "Functions",
};

const metrics = Object.keys(metricLabels) as Array<keyof CoverageTotals>;

const dateFormat = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

/** "+0.40" in green, "−0.40" in red, nothing when the value did not change or there is nothing to compare with. */
function Change({ current, previous }: { current: number; previous: number | undefined }) {
    if (previous === undefined) {
        return null;
    }
    // Rounded, so two equal numbers from the file never show a change like "+0.00".
    const change = Math.round((current - previous) * 100) / 100;
    if (change === 0) {
        return null;
    }
    let text = `−${Math.abs(change).toFixed(2)}`;
    if (change > 0) {
        text = `+${change.toFixed(2)}`;
    }
    return <span className={cn("text-sm", change > 0 ? "text-success" : "text-destructive")}>{text}</span>;
}

/**
 * The commit the numbers belong to. A measurement with uncommitted changes is committed together
 * with those changes, so it belongs to the commit after the one it was measured on.
 */
function MeasuredCommit({ measurement }: { measurement: CoverageMeasurement }) {
    if (measurement.uncommittedChanges) {
        return <>after {measurement.commit}</>;
    }
    return <>{measurement.commit}</>;
}

/** Lines, branches and functions of one package, each with its change since the measurement before. */
function TotalsCell({ totals, previous }: { totals: CoverageTotals; previous: CoverageTotals | undefined }) {
    return (
        // whitespace-normal: the table cells of shadcn do not wrap, which would be too wide on a phone.
        <TableCell className="align-top whitespace-normal">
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

/** The coverage history, newest first, so the latest numbers and their changes are on top. */
export function CoverageTable({ measurements }: { measurements: CoverageMeasurement[] }) {
    // Each measurement is compared with the one before it in time.
    const rows = measurements.map((measurement, index) => ({ measurement, previous: measurements[index - 1] })).reverse();

    return (
        // In a card like the lists on the other pages, so the table does not float on the background.
        <Card className="p-2">
            <Table aria-label="Coverage history">
                <TableHeader>
                    <TableRow>
                        <TableHead>Measured</TableHead>
                        <TableHead>Frontend</TableHead>
                        <TableHead>Backend</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {rows.map(({ measurement, previous }) => (
                        <TableRow key={measurement.date}>
                            <TableCell className="align-top whitespace-normal">
                                <div>{dateFormat.format(new Date(measurement.date))}</div>
                                <div className="text-sm text-muted-foreground">
                                    <MeasuredCommit measurement={measurement} />
                                </div>
                            </TableCell>
                            <TotalsCell totals={measurement.frontend} previous={previous?.frontend} />
                            <TotalsCell totals={measurement.backend} previous={previous?.backend} />
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </Card>
    );
}
