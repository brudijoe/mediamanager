import { Gauge } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { coverageHistory } from "./coverage-history";
import { CoverageTable } from "./coverage-table";

/**
 * "/coverage": how much of frontend and backend the tests cover, per run of `npm run coverage`,
 * so a change can be compared with the numbers before it.
 */
export function CoveragePage() {
    let content = <CoverageTable measurements={coverageHistory} />;
    if (coverageHistory.length === 0) {
        content = <EmptyState icon={Gauge} title="No coverage measured yet" description="Run npm run coverage in the repository." />;
    }

    return (
        <section className="space-y-6">
            <PageHeader title="Coverage" />
            {content}
        </section>
    );
}
