import { useState } from "react";
import { Gauge } from "lucide-react";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { EmptyState } from "@/components/common/empty-state";
import { LinkBox } from "@/components/common/link-box";
import { countLabel } from "@/lib/count-label";
import { coverageHistory, coverageWeeks, coverageYearPath, groupWeeksByYear } from "./coverage-history";
import { SystemPageHeader } from "@/routes/system/system-page-header";
import { CoverageTable } from "./coverage-table";

/** All weeks in one box, then one link per year, like an artist's music. */
function CoverageYears() {
    const [allOpen, setAllOpen] = useState(false);
    const weeks = coverageWeeks(coverageHistory);

    return (
        <div className="space-y-3">
            <CollapsibleBox
                title="All coverage"
                meta={countLabel(weeks.length, "week", "weeks")}
                label={`All coverage (${weeks.length})`}
                open={allOpen}
                onOpenChange={setAllOpen}
            >
                <CoverageTable weeks={weeks} label="All coverage" />
            </CollapsibleBox>

            {groupWeeksByYear(weeks).map((group) => (
                <LinkBox
                    key={group.year}
                    title={String(group.year)}
                    meta={countLabel(group.weeks.length, "week", "weeks")}
                    label={`Coverage ${group.year} (${group.weeks.length})`}
                    to={coverageYearPath(group.year)}
                />
            ))}
        </div>
    );
}

/**
 * "/system/coverage": how much of the app, the extension and the backend the tests cover, one measurement per calendar
 * week, so the weeks can be compared. Single runs differ too little to say anything.
 */
export function CoveragePage() {
    let content = <CoverageYears />;
    if (coverageHistory.length === 0) {
        content = <EmptyState icon={Gauge} color="coverage" title="No coverage measured yet" description="The weekly workflow coverage-history.yml measures it on Sunday evening." />;
    }

    return (
        <section className="space-y-3">
            <SystemPageHeader current="Coverage" title="Coverage" />
            {content}
        </section>
    );
}
