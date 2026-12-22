import { Activity, Cpu, FlaskConical, Gauge, HardDrive, HardDriveDownload } from "lucide-react";
import { SectionCard } from "@/components/common/section-card";
import { PageHeader } from "@/components/layout/page-header";
import { useHealth } from "@/hooks/useHealth";
import { useSystemStatusTitle } from "@/hooks/useSystemState";
import { formatAge } from "@/lib/backup-age";
import { useSystem } from "@/hooks/useSystem";
import { coverageHistory, weekCountLabel } from "@/routes/coverage/coverage-history";
import { formatTemperature, formatUptime, freeSpaceLabel } from "./system-format";
import { COVERAGE_PATH, SYSTEM_BACKUP_PATH, SYSTEM_PI_PATH, SYSTEM_STATUS_PATH, SYSTEM_STORAGE_PATH, SYSTEM_TESTS_PATH } from "./system-paths";
import { latestTestCount, testCountLabel } from "./test-history";

/** Info lines of the Storage and Raspberry Pi cards. Empty while loading or when the backend cannot answer. */
function useHostMeta() {
    // Not thrown to the page: the Status card has to open especially while the database is down.
    const { data: system } = useSystem({ throwOnError: false });
    if (!system) {
        return { storage: "", pi: "" };
    }

    let pi = `Up ${formatUptime(system.host.uptimeSeconds)}`;
    if (system.host.cpuTemperatureCelsius !== null) {
        pi = `${formatTemperature(system.host.cpuTemperatureCelsius)} · ${pi}`;
    }
    return { storage: freeSpaceLabel(system.disk.freeBytes, system.disk.totalBytes), pi };
}

/** "3 hours ago", "None yet", or empty while the health check has no answer. */
function useBackupMeta(): string {
    const { data: health, isOperational } = useHealth();
    if (!health || !isOperational) {
        return "";
    }
    if (!health.lastBackupAt) {
        return "None yet";
    }
    return formatAge(new Date(health.lastBackupAt), new Date(health.timestamp));
}

function testsMeta(): string {
    const count = latestTestCount(coverageHistory);
    if (count === undefined) {
        return "Not counted yet";
    }
    return testCountLabel(count);
}

/**
 * "/system": facts for the developer rather than for daily use, one card per part like the
 * sections of an artist. Saves logging in to the Pi to check its disk or temperature.
 */
export function SystemPage() {
    const statusTitle = useSystemStatusTitle();
    const hostMeta = useHostMeta();
    const backupMeta = useBackupMeta();

    return (
        <section className="space-y-3">
            <PageHeader title="System" />
            {/* The same grid as the artist page's sections. */}
            <ul aria-label="System sections" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <SectionCard icon={Activity} color="status" label="Status" meta={statusTitle} to={SYSTEM_STATUS_PATH} />
                <SectionCard icon={HardDrive} color="storage" label="Storage" meta={hostMeta.storage} to={SYSTEM_STORAGE_PATH} />
                <SectionCard icon={HardDriveDownload} color="backup" label="Backup" meta={backupMeta} to={SYSTEM_BACKUP_PATH} />
                <SectionCard icon={Cpu} color="pi" label="Raspberry Pi" meta={hostMeta.pi} to={SYSTEM_PI_PATH} />
                <SectionCard icon={Gauge} color="coverage" label="Coverage" meta={weekCountLabel(coverageHistory.length)} to={COVERAGE_PATH} />
                <SectionCard icon={FlaskConical} color="tests" label="Tests" meta={testsMeta()} to={SYSTEM_TESTS_PATH} />
            </ul>
        </section>
    );
}
