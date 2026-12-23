import { format } from "date-fns";
import type { SystemInfoDto } from "@/api/system";
import { InfoAlert } from "@/components/common/info-alert";
import { SystemCard, SystemFact, SystemFacts } from "@/components/common/system-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useHealth } from "@/hooks/useHealth";
import { useSystem } from "@/hooks/useSystem";
import { SystemPageHeader } from "./system-page-header";
import { formatBytes, formatTemperature, formatUptime, temperatureClassName } from "./system-format";

const loadFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Temperature({ celsius }: { celsius: number | null }) {
    // Linux reports none when the sensor cannot be read.
    if (celsius === null) {
        return <span className="text-muted-foreground">Not available</span>;
    }
    return <span className={temperatureClassName(celsius)}>{formatTemperature(celsius)}</span>;
}

function PiFacts({ system }: { system: SystemInfoDto }) {
    const { host } = system;
    const load = host.loadAverage;
    return (
        <SystemCard>
            <SystemFacts>
                <SystemFact label="CPU temperature">
                    <Temperature celsius={host.cpuTemperatureCelsius} />
                </SystemFact>
                <SystemFact label="Memory">
                    {formatBytes(host.memory.availableBytes)} free of {formatBytes(host.memory.totalBytes)}
                </SystemFact>
                {/* The average number of busy cores; up to the number of cores the Pi keeps up. */}
                <SystemFact label="Load">
                    {loadFormat.format(load.oneMinute)} · {loadFormat.format(load.fiveMinutes)} · {loadFormat.format(load.fifteenMinutes)}
                    <span className="text-muted-foreground"> (1, 5, 15 min)</span>
                </SystemFact>
                <SystemFact label="Cores">{host.cpuCount}</SystemFact>
                <SystemFact label="Uptime">{formatUptime(host.uptimeSeconds)}</SystemFact>
                <SystemFact label="Measured">{format(new Date(system.measuredAt), "HH:mm:ss")}</SystemFact>
            </SystemFacts>
        </SystemCard>
    );
}

/**
 * "/system/raspberry-pi": temperature, memory and load of the Pi, without logging in to it.
 * In development the backend runs on the PC and would report the PC's memory and load, so a
 * hint takes the place of the facts.
 */
export function RaspberryPiPage() {
    const { data: system, isPending } = useSystem();
    const { isPending: isHealthPending, isDevelopment } = useHealth();

    let content = <Skeleton role="status" aria-label="Loading the Raspberry Pi" className="h-60 rounded-xl" />;
    // Waits for the health check, too, so the PC's facts never flash up in development.
    if (!isPending && !isHealthPending && system) {
        content = <PiFacts system={system} />;
    }
    if (isDevelopment) {
        content = (
            <InfoAlert title="Only available in production.">
                In development the backend runs on your PC, so temperature, memory, load, cores and uptime
                would be the PC&apos;s. Open this page in the app on the Raspberry Pi to see its facts.
            </InfoAlert>
        );
    }

    return (
        <section className="space-y-3">
            <SystemPageHeader current="Raspberry Pi" title="Raspberry Pi" />
            {content}
        </section>
    );
}
