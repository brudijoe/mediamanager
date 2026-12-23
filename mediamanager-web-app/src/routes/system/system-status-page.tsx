import { SystemStatusCard } from "@/components/system-status";
import { SystemPageHeader } from "./system-page-header";

/** "/system/status": whether the backend and the database are online, and which commit runs. */
export function SystemStatusPage() {
    return (
        <section className="space-y-3">
            <SystemPageHeader current="Status" title="System status" />
            <SystemStatusCard />
        </section>
    );
}
