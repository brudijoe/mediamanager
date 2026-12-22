import { useParams } from "react-router";
import { CircleAlert } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { COVERAGE_PATH } from "@/routes/system/system-paths";
import { SystemPageHeader } from "@/routes/system/system-page-header";
import { Card } from "@/components/ui/card";
import { coverageHistory, coverageWeeks, weekYear } from "./coverage-history";
import { CoverageTable } from "./coverage-table";

/** "/system/coverage/2026": the weeks of one year, newest first. */
export function CoverageYearPage() {
    const { year = "" } = useParams<{ year: string }>();
    const weeks = coverageWeeks(coverageHistory).filter((week) => String(weekYear(week.measurement.week)) === year);

    let content = <EmptyState icon={CircleAlert} title={`No coverage measured in ${year}`} />;
    if (weeks.length > 0) {
        // In a card like the opened "All coverage" box, so the table looks the same on both pages.
        content = (
            <Card className="p-2">
                <CoverageTable weeks={weeks} label={`Coverage ${year}`} />
            </Card>
        );
    }

    return (
        <section className="space-y-3">
            <SystemPageHeader parents={[{ label: "Coverage", to: COVERAGE_PATH }]} current={year} title={`Coverage ${year}`} />
            {content}
        </section>
    );
}
