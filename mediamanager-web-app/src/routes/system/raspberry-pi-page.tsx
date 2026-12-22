import type { SystemInfoDto } from "@/api/system";
import { DetailRow, FactsCard } from "@/components/common/detail-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useSystem } from "@/hooks/useSystem";
import { SystemPageHeader } from "./system-page-header";
import { formatBytes, formatTemperature, formatUptime, temperatureClassName } from "./system-format";

const loadFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const timeFormat = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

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
        <FactsCard>
            <DetailRow label="CPU temperature">
                <Temperature celsius={host.cpuTemperatureCelsius} />
            </DetailRow>
            <DetailRow label="Memory">
                {formatBytes(host.memory.availableBytes)} free of {formatBytes(host.memory.totalBytes)}
            </DetailRow>
            {/* The average number of busy cores; up to the number of cores the Pi keeps up. */}
            <DetailRow label="Load">
                {loadFormat.format(load.oneMinute)} · {loadFormat.format(load.fiveMinutes)} · {loadFormat.format(load.fifteenMinutes)}
                <span className="text-muted-foreground"> (1, 5, 15 min)</span>
            </DetailRow>
            <DetailRow label="Cores">{host.cpuCount}</DetailRow>
            <DetailRow label="Uptime">{formatUptime(host.uptimeSeconds)}</DetailRow>
            <DetailRow label="Measured">{timeFormat.format(new Date(system.measuredAt))}</DetailRow>
        </FactsCard>
    );
}

/** "/system/raspberry-pi": temperature, memory and load of the Pi, without logging in to it. */
export function RaspberryPiPage() {
    const { data: system, isPending } = useSystem();

    let content = <Skeleton role="status" aria-label="Loading the Raspberry Pi" className="h-56 rounded-xl" />;
    if (!isPending && system) {
        content = <PiFacts system={system} />;
    }

    return (
        <section className="space-y-3">
            <SystemPageHeader current="Raspberry Pi" title="Raspberry Pi" />
            {/* A card as wide as the page would stay mostly empty, because the facts are short. */}
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{content}</div>
        </section>
    );
}
