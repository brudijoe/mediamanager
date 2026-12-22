import { FlaskConical } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { Card } from "@/components/ui/card";
import { coverageHistory } from "@/routes/coverage/coverage-history";
import { SystemPageHeader } from "./system-page-header";
import { testWeeks } from "./test-history";
import { TestsTable } from "./tests-table";

/**
 * "/system/tests": how many tests ran, per week. Counted by the weekly workflow
 * coverage-history.yml together with the coverage, so both tell the same week.
 */
export function TestsPage() {
    const weeks = testWeeks(coverageHistory);

    let content = (
        <EmptyState
            icon={FlaskConical}
            color="tests"
            title="No tests counted yet"
            description="The weekly workflow coverage-history.yml counts them on Sunday evening."
        />
    );
    if (weeks.length > 0) {
        // In a card like the coverage table of a year.
        content = (
            <Card className="p-2">
                <TestsTable weeks={weeks} />
            </Card>
        );
    }

    return (
        <section className="space-y-3">
            <SystemPageHeader current="Tests" title="Tests" />
            {content}
        </section>
    );
}
