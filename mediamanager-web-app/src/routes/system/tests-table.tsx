import { cn } from "cn";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { weekNumber, type TestCounts } from "@/routes/coverage/coverage-history";
import { formatCount, totalTests, type TestWeek } from "./test-history";

const dateFormat = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

/** "+12" in green, "−3" in red, nothing without a change or a week to compare with. */
function Change({ current, previous }: { current: number; previous: number | undefined }) {
    if (previous === undefined || current === previous) {
        return null;
    }
    const change = current - previous;
    let text = `−${formatCount(Math.abs(change))}`;
    if (change > 0) {
        text = `+${formatCount(change)}`;
    }
    // Fewer tests is worth a look: one may have been lost in a refactoring.
    return <span className={cn("text-sm", change > 0 ? "text-success" : "text-destructive")}>{text}</span>;
}

/** Like the coverage table: below `sm:` a week's cells lie below each other, so every cell names its part. */
const stackedCellClassName = "block align-top whitespace-normal sm:table-cell";

type CountCellProps = {
    label: string;
    count: number;
    previous: number | undefined;
};

function CountCell({ label, count, previous }: CountCellProps) {
    return (
        <TableCell className={stackedCellClassName}>
            {/* flex-wrap: on the smallest phone the change moves below the number. */}
            <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium sm:hidden">{label}</span>
                {formatCount(count)}
                <Change current={count} previous={previous} />
            </div>
        </TableCell>
    );
}

const parts: Array<{ key: keyof TestCounts; label: string }> = [
    { key: "app", label: "App" },
    { key: "extension", label: "Extension" },
    { key: "backend", label: "Backend" },
];

/** One row per counted week, newest first, with the change since the week before. */
export function TestsTable({ weeks }: { weeks: TestWeek[] }) {
    return (
        <Table aria-label="Tests" className="block sm:table">
            <TableHeader className="hidden sm:table-header-group">
                <TableRow>
                    <TableHead>Week</TableHead>
                    {parts.map((part) => (
                        <TableHead key={part.key}>{part.label}</TableHead>
                    ))}
                    <TableHead>Total</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody className="block sm:table-row-group">
                {weeks.map(({ week, date, commit, tests, previous }) => (
                    <TableRow key={week} className="block sm:table-row">
                        <TableCell className={stackedCellClassName}>
                            <div>Week {weekNumber(week)}</div>
                            <div className="text-sm text-muted-foreground">{dateFormat.format(new Date(date))}</div>
                            <div className="text-sm text-muted-foreground">{commit}</div>
                        </TableCell>
                        {parts.map((part) => (
                            <CountCell key={part.key} label={part.label} count={tests[part.key]} previous={previous?.[part.key]} />
                        ))}
                        <CountCell label="Total" count={totalTests(tests)} previous={previous ? totalTests(previous) : undefined} />
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}
