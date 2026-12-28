import { Activity, Cpu, FlaskConical, Gauge, HardDrive, HardDriveDownload } from "lucide-react";
import { SectionCard, SectionCardGrid } from "@/components/common/section-card";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { useHealth } from "@/hooks/useHealth";
import { useSystemStatusTitle } from "@/hooks/useSystemState";
import { formatAge } from "@/lib/format-date";
import { useSystem } from "@/hooks/useSystem";
import { countLabel } from "@/lib/count-label";
import { coverageHistory } from "@/routes/coverage/coverage-history";
import { formatTemperature, formatUptime, freeSpaceLabel } from "./system-format";
import { COVERAGE_PATH, SYSTEM_BACKUP_PATH, SYSTEM_PI_PATH, SYSTEM_STATUS_PATH, SYSTEM_STORAGE_PATH, SYSTEM_TESTS_PATH } from "./system-paths";
import { latestTestCount, testCountLabel } from "./test-history";

/** Info lines of the Storage and Raspberry Pi cards. Empty while loading or when the backend cannot answer. */
function useHostMeta() {
    // Not thrown to the page: the Status card has to open especially while the database is down.
    const { data: system } = useSystem({ throwOnError: false });
    const { isPending: isHealthPending, isDevelopment } = useHealth();
    // The backend would report the PC's disk and memory (see RaspberryPiPage).
    if (isDevelopment) {
        return { storage: "Disk only in production", pi: "Only in production" };
    }
    // Until the health check answers, the facts could be the PC's.
    if (!system || isHealthPending) {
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
    const { data: health, isOperational, isDevelopment } = useHealth();
    // The PC reports its backups only to the Pi.
    if (isDevelopment) {
        return "Only in production";
    }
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
            {/* A breadcrumb like on the pages below, so "System" stays the same when "› Status" joins it.
                One wrapper, so space-y-3 adds no gap for the hidden title. */}
            <div>
                <h1 className="sr-only">System</h1>
                <DetailBreadcrumb parents={[]} current="System" />
            </div>
            {/* The same grid as the artist page's sections. */}
            <SectionCardGrid label="System sections">
                <SectionCard icon={Activity} color="status" label="Status" meta={statusTitle} to={SYSTEM_STATUS_PATH} />
                <SectionCard icon={HardDrive} color="storage" label="Storage" meta={hostMeta.storage} to={SYSTEM_STORAGE_PATH} />
                <SectionCard icon={HardDriveDownload} color="backup" label="Backup" meta={backupMeta} to={SYSTEM_BACKUP_PATH} />
                <SectionCard icon={Cpu} color="pi" label="Raspberry Pi" meta={hostMeta.pi} to={SYSTEM_PI_PATH} />
                <SectionCard icon={Gauge} color="coverage" label="Coverage" meta={countLabel(coverageHistory.length, "week", "weeks")} to={COVERAGE_PATH} />
                <SectionCard icon={FlaskConical} color="tests" label="Tests" meta={testsMeta()} to={SYSTEM_TESTS_PATH} />
            </SectionCardGrid>
        </section>
    );
}
