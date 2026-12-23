import { useState } from "react";
import { Gauge } from "lucide-react";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { EmptyState } from "@/components/common/empty-state";
import { LinkBox } from "@/components/common/link-box";
import { coverageHistory, coverageWeeks, coverageYearPath, groupWeeksByYear, weekCountLabel } from "./coverage-history";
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
                meta={weekCountLabel(weeks.length)}
                label={`All coverage (${weeks.length})`}
                open={allOpen}
                onOpenChange={setAllOpen}
            >
                {/* -mx-2: the cells have their own padding, so the text lines up with the box's title,
                    like in the card of a year. */}
                <div className="-mx-2">
                    <CoverageTable weeks={weeks} label="All coverage" />
                </div>
            </CollapsibleBox>

            {groupWeeksByYear(weeks).map((group) => (
                <LinkBox
                    key={group.year}
                    title={String(group.year)}
                    meta={weekCountLabel(group.weeks.length)}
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
