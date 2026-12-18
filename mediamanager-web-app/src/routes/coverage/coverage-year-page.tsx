import { useParams } from "react-router";
import { CircleAlert } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { COVERAGE_PATH } from "@/components/layout/header-links";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { Card } from "@/components/ui/card";
import { coverageHistory, coverageWeeks, weekYear } from "./coverage-history";
import { CoverageTable } from "./coverage-table";

/** "/coverage/2026": the weeks of one year, newest first. */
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
            {/* The breadcrumb names the page; one wrapper, so space-y-3 adds no gap for the hidden title. */}
            <div>
                <h1 className="sr-only">Coverage {year}</h1>
                <DetailBreadcrumb parents={[{ label: "Coverage", to: COVERAGE_PATH }]} current={year} />
            </div>
            {content}
        </section>
    );
}
