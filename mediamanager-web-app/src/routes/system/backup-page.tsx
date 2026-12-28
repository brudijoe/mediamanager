import { format } from "date-fns";
import { InfoAlert } from "@/components/common/info-alert";
import { SystemCard, SystemFact, SystemFacts, SystemNote } from "@/components/common/system-card";
import { WarningAlert } from "@/components/common/warning-alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useHealth } from "@/hooks/useHealth";
import { getHealthBackupAge } from "@/hooks/useSystemState";
import { backupAgeClassNames } from "@/lib/backup-age";
import { formatAge } from "@/lib/format-date";
import { SystemPageHeader } from "./system-page-header";

function BackupFacts({ health }: { health: ReturnType<typeof useHealth> }) {
    // The health check answers even while the database is down, but then it cannot read the backups.
    if (!health.data || health.isError || !health.isOperational) {
        return (
            <SystemCard>
                <SystemFacts>
                    <SystemFact label="Last backup">
                        <span className="text-muted-foreground">Unknown while the backend or the database is offline</span>
                    </SystemFact>
                </SystemFacts>
            </SystemCard>
        );
    }

    const { lastBackupAt, timestamp } = health.data;
    if (!lastBackupAt) {
        return (
            <SystemCard>
                <SystemFacts>
                    <SystemFact label="Last backup">
                        <span className="text-destructive">None yet</span>
                    </SystemFact>
                </SystemFacts>
                <SystemNote>
                    <WarningAlert title="The PC has not reported a backup yet.">
                        Set MEDIAMANAGER_URL in the PC's .env, then the backup reports itself here (scripts/backup/README.md).
                    </WarningAlert>
                </SystemNote>
            </SystemCard>
        );
    }

    const finishedAt = new Date(lastBackupAt);
    return (
        <SystemCard>
            <SystemFacts>
                <SystemFact label="Last backup">
                    {/* Traffic light: amber after 2 days, red after a week. The header's dot shows the same. */}
                    <span className={backupAgeClassNames[getHealthBackupAge(health)]}>{formatAge(finishedAt, new Date(timestamp))}</span>
                </SystemFact>
                <SystemFact label="Finished">{format(finishedAt, "dd.MM.yyyy, HH:mm")}</SystemFact>
            </SystemFacts>
        </SystemCard>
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
    // Otherwise it would ask to set up a backup that already runs, only not for this database.
    if (health.isDevelopment) {
        content = (
            <InfoAlert title="Only available in production.">
                The PC backs up the Raspberry Pi and reports it there, so the development setup never gets a
                report. Open this page in the app on the Raspberry Pi to see the last backup.
            </InfoAlert>
        );
    }

    return (
        <section className="space-y-3">
            <SystemPageHeader current="Backup" title="Backup" />
            {content}
        </section>
    );
}
