import type { TestCounts } from "@/routes/coverage/coverage-history";
import { NumberChange } from "@/components/common/number-change";
import { WeekRow, WeekTable, WeekTableCell } from "@/routes/coverage/week-table";
import { formatCount, totalTests, type TestWeek } from "./test-history";

/** "+12" or "−3", nothing without a change or a week to compare with. */
function Change({ current, previous }: { current: number; previous: number | undefined }) {
    if (previous === undefined || current === previous) {
        return null;
    }
    // Fewer tests (red) is worth a look: one may have been lost in a refactoring.
    return <NumberChange change={current - previous} formatNumber={formatCount} />;
}

type CountCellProps = {
    label: string;
    count: number;
    previous: number | undefined;
};

function CountCell({ label, count, previous }: CountCellProps) {
    return (
        <WeekTableCell>
            {/* Stacked on a phone, the number sits at the right edge like on the other System pages. */}
            <div className="flex items-baseline justify-between gap-x-2 sm:justify-start">
                <span className="text-muted-foreground sm:hidden">{label}</span>
                {/* flex-wrap: in a narrow column the change moves below the number. */}
                <span className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
                    {formatCount(count)}
                    <Change current={count} previous={previous} />
                </span>
            </div>
        </WeekTableCell>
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
        <WeekTable label="Tests" columns={[...parts.map((part) => part.label), "Total"]}>
            {weeks.map(({ week, date, commit, tests, previous }) => (
                <WeekRow key={week} week={week} date={date} commit={commit}>
                    {parts.map((part) => (
                        <CountCell key={part.key} label={part.label} count={tests[part.key]} previous={previous?.[part.key]} />
                    ))}
                    <CountCell label="Total" count={totalTests(tests)} previous={previous ? totalTests(previous) : undefined} />
                </WeekRow>
            ))}
        </WeekTable>
    );
}
