import { format } from "date-fns";
import type { SystemInfoDto } from "@/api/system";
import { SystemCard, SystemFact, SystemFacts } from "@/components/common/system-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useSystem } from "@/hooks/useSystem";
import { SystemPageHeader } from "./system-page-header";
import { formatBytes, formatTemperature, formatUptime, temperatureClassName } from "./system-format";

const loadFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Temperature({ celsius }: { celsius: number | null }) {
    // Only a Raspberry Pi (Linux with a thermal zone) reports one; in development on Windows there is none.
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

/** "/system/raspberry-pi": temperature, memory and load of the Pi, without logging in to it. */
export function RaspberryPiPage() {
    const { data: system, isPending } = useSystem();

    let content = <Skeleton role="status" aria-label="Loading the Raspberry Pi" className="h-60 rounded-xl" />;
    if (!isPending && system) {
        content = <PiFacts system={system} />;
    }

    return (
        <section className="space-y-3">
            <SystemPageHeader current="Raspberry Pi" title="Raspberry Pi" />
            {content}
        </section>
    );
}
