import type { ReactNode } from "react";
import { format } from "date-fns";
import { cn } from "cn";
import { roundedStackedTableBodyClassName } from "@/components/common/rounded-rows";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { weekNumber } from "./coverage-history";

type WeekTableProps = {
    /** Accessible name of the table, e.g. "Coverage 2026". */
    label: string;
    /** Headers right of "Week", e.g. "App". */
    columns: string[];
    /** One `WeekRow` per week, newest first. */
    children: ReactNode;
};

/**
 * One row per calendar week, for the coverage and the tests. The columns do not fit a phone, so
 * below `sm:` the header is hidden and a week's cells lie below each other; every cell then names its part.
 */
export function WeekTable({ label, columns, children }: WeekTableProps) {
    return (
        <Table aria-label={label} className="block sm:table">
            <TableHeader className="hidden sm:table-header-group">
                <TableRow className="hover:bg-transparent">
                    <TableHead>Week</TableHead>
                    {columns.map((column) => (
                        <TableHead key={column}>{column}</TableHead>
                    ))}
                </TableRow>
            </TableHeader>
            <TableBody className={cn("block sm:table-row-group", roundedStackedTableBodyClassName)}>{children}</TableBody>
        </Table>
    );
}

/** One cell of a `WeekRow`. */
export function WeekTableCell({ children }: { children: ReactNode }) {
    // whitespace-normal: the table cells of shadcn do not wrap.
    return <TableCell className="block align-top whitespace-normal sm:table-cell">{children}</TableCell>;
}

type WeekRowProps = {
    /** ISO week, e.g. "2026-W52". */
    week: string;
    date: string;
    commit: string;
    /** The other cells, as `WeekTableCell`s. */
    children: ReactNode;
};

/** A row that starts with the week, the day it was measured and the commit. */
export function WeekRow({ week, date, commit, children }: WeekRowProps) {
    return (
        <TableRow className="block sm:table-row">
            <WeekTableCell>
                <div>Week {weekNumber(week)}</div>
                {/* The day of the last run in that week, which also tells the year. */}
                <div className="text-sm text-muted-foreground">{format(new Date(date), "dd.MM.yyyy")}</div>
                <div className="text-sm text-muted-foreground">{commit}</div>
            </WeekTableCell>
            {children}
        </TableRow>
    );
}

type WeekChangeProps = {
    /** Change since the week before; not 0. */
    change: number;
    /** Formats the number without its sign, e.g. "0.80". */
    formatNumber: (value: number) => string;
};

/** "+12" in green, "−3" in red. */
export function WeekChange({ change, formatNumber }: WeekChangeProps) {
    let text = `−${formatNumber(Math.abs(change))}`;
    if (change > 0) {
        text = `+${formatNumber(change)}`;
    }
    return <span className={cn("text-sm", change > 0 ? "text-success" : "text-destructive")}>{text}</span>;
}
