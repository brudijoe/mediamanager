import { SystemStatusCard } from "@/components/system-status";
import { SystemPageHeader } from "./system-page-header";

/** "/system/status": whether the backend and the database are online, and which commit runs. */
export function SystemStatusPage() {
    return (
        <section className="space-y-3">
            <SystemPageHeader current="Status" title="System status" />
            {/* A card as wide as the page would stay mostly empty; the same columns as the other System pages. */}
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                <SystemStatusCard />
            </div>
        </section>
    );
}
