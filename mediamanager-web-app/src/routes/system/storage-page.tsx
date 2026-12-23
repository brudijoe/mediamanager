import type { SystemInfoDto } from "@/api/system";
import { InfoAlert } from "@/components/common/info-alert";
import { SystemCard, SystemFact, SystemFacts, SystemNote } from "@/components/common/system-card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useSystem } from "@/hooks/useSystem";
import { SystemPageHeader } from "./system-page-header";
import { deviceKind, formatBytes, freePercent, freeSpaceClassName, pictureCountLabel } from "./system-format";

type Totals = { count: number; bytes: number };

/** "120 pictures · 6 MB". */
function totalsLabel(totals: Totals): string {
    return `${pictureCountLabel(totals.count)} · ${formatBytes(totals.bytes)}`;
}

/** "/dev/sda2 · USB drive": the device and, when its name tells, the kind of disk. */
function DeviceName({ device }: { device: string }) {
    const kind = deviceKind(device);
    if (!kind) {
        return device;
    }
    return (
        <>
            {device} <span className="text-muted-foreground">· {kind}</span>
        </>
    );
}

function DiskCard({ disk }: { disk: SystemInfoDto["disk"] }) {
    const usedBytes = disk.totalBytes - disk.freeBytes;
    return (
        <SystemCard title="Disk">
            <div className="px-2">
                <Progress value={100 - freePercent(disk.freeBytes, disk.totalBytes)} aria-label="Used disk space" />
            </div>
            <SystemFacts>
                <SystemFact label="Free">
                    {/* Traffic light: amber below 20 %, red below 10 %. */}
                    <span className={freeSpaceClassName(disk.freeBytes, disk.totalBytes)}>
                        {formatBytes(disk.freeBytes)} ({freePercent(disk.freeBytes, disk.totalBytes)} %)
                    </span>
                </SystemFact>
                <SystemFact label="Used">{formatBytes(usedBytes)}</SystemFact>
                <SystemFact label="Total">{formatBytes(disk.totalBytes)}</SystemFact>
                {/* Which disk this is, so it is clear what the numbers above measure. */}
                {disk.device && (
                    <SystemFact label="Device">
                        <DeviceName device={disk.device} />
                    </SystemFact>
                )}
                {disk.filesystem && <SystemFact label="Filesystem">{disk.filesystem}</SystemFact>}
                {/* On the Pi the pictures are a Docker volume: its folder on the Pi is what one finds when logged in. */}
                <SystemFact label="Folder">{disk.hostPath ?? disk.folder}</SystemFact>
            </SystemFacts>
        </SystemCard>
    );
}

function PicturesCard({ pictures }: { pictures: SystemInfoDto["pictures"] }) {
    const total = {
        count: pictures.members.count + pictures.channels.count + pictures.highlights.count,
        bytes: pictures.members.bytes + pictures.channels.bytes + pictures.highlights.bytes,
    };
    return (
        <SystemCard title="Pictures">
            <SystemFacts>
                <SystemFact label="Members">{totalsLabel(pictures.members)}</SystemFact>
                <SystemFact label="Channels">{totalsLabel(pictures.channels)}</SystemFact>
                <SystemFact label="Highlights">{totalsLabel(pictures.highlights)}</SystemFact>
                <SystemFact label="Total">{totalsLabel(total)}</SystemFact>
                {/* Left behind when removing a replaced picture failed; nothing shows them any more. */}
                {pictures.unused.count > 0 && (
                    <SystemFact label="Unused">
                        <span className="text-warning">{totalsLabel(pictures.unused)}</span>
                    </SystemFact>
                )}
            </SystemFacts>
            <SystemNote>
                <InfoAlert title="Video thumbnails and album covers take no space on the Pi.">
                    They load from YouTube.
                </InfoAlert>
            </SystemNote>
        </SystemCard>
    );
}

function DatabaseCard({ database }: { database: SystemInfoDto["database"] }) {
    return (
        <SystemCard title="Database">
            <SystemFacts>
                <SystemFact label="Total">{formatBytes(database.bytes)}</SystemFact>
                {/* Largest first, with their indexes; the names are the tables of schema.ts. */}
                {database.tables.map((table) => (
                    <SystemFact key={table.name} label={table.name}>
                        {formatBytes(table.bytes)}
                    </SystemFact>
                ))}
            </SystemFacts>
        </SystemCard>
    );
}

// One card below the other on every screen: side by side, the database's long list left the
// short cards beside it mostly empty.
const gridClassName = "grid gap-3";

function StorageSkeleton() {
    return (
        <div role="status" aria-label="Loading storage" className={gridClassName}>
            <Skeleton className="h-72 rounded-xl" />
            <Skeleton className="h-72 rounded-xl" />
            <Skeleton className="h-168 rounded-xl" />
        </div>
    );
}

/** "/system/storage": how full the Pi's disk is and what takes the space (pictures, database). */
export function StoragePage() {
    const { data: system, isPending } = useSystem();

    let content = <StorageSkeleton />;
    if (!isPending && system) {
        content = (
            <div className={gridClassName}>
                <DiskCard disk={system.disk} />
                <PicturesCard pictures={system.pictures} />
                <DatabaseCard database={system.database} />
            </div>
        );
    }

    return (
        <section className="space-y-3">
            <SystemPageHeader current="Storage" title="Storage" />
            {content}
        </section>
    );
}
