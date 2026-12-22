import { format } from "date-fns";
import { DetailRow, FactsCard } from "@/components/common/detail-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useHealth } from "@/hooks/useHealth";
import { getHealthBackupAge } from "@/hooks/useSystemState";
import { backupAgeClassNames, formatAge } from "@/lib/backup-age";
import { SystemPageHeader } from "./system-page-header";


function BackupFacts({ health }: { health: ReturnType<typeof useHealth> }) {
    // The health check answers even while the database is down, but then it cannot read the backups.
    if (!health.data || health.isError || !health.isOperational) {
        return (
            <FactsCard>
                <DetailRow label="Last backup">
                    <span className="text-muted-foreground">Unknown while the backend or the database is offline</span>
                </DetailRow>
            </FactsCard>
        );
    }

    const { lastBackupAt, timestamp } = health.data;
    if (!lastBackupAt) {
        return (
            <FactsCard>
                <DetailRow label="Last backup">
                    <span className="text-destructive">None yet</span>
                </DetailRow>
                <DetailRow label="Setup">
                    <span className="text-muted-foreground">
                        Set MEDIAMANAGER_URL in the PC's .env, then the backup reports itself here (scripts/backup/README.md).
                    </span>
                </DetailRow>
            </FactsCard>
        );
    }

    const finishedAt = new Date(lastBackupAt);
    return (
        <FactsCard>
            <DetailRow label="Last backup">
                {/* Traffic light: amber after 2 days, red after a week. The header's dot shows the same. */}
                <span className={backupAgeClassNames[getHealthBackupAge(health)]}>{formatAge(finishedAt, new Date(timestamp))}</span>
            </DetailRow>
            <DetailRow label="Finished">{format(finishedAt, "dd.MM.yyyy, HH:mm")}</DetailRow>
        </FactsCard>
    );
}

/**
 * "/system/backup": when the last backup reached the PC (ADR 0030). ntfy only reports a run that
 * failed; this also shows a run that never started (the task is gone, the PC was not used).
 */
export function BackupPage() {
    const health = useHealth();

    let content = <Skeleton role="status" aria-label="Loading the backup" className="h-24 rounded-xl" />;
    if (!health.isPending) {
        content = <BackupFacts health={health} />;
    }

    return (
        <section className="space-y-3">
            <SystemPageHeader current="Backup" title="Backup" />
            {/* A card as wide as the page would stay mostly empty, like the Raspberry Pi page. */}
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{content}</div>
        </section>
    );
}
