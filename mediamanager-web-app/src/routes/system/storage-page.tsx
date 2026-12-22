import type { SystemInfoDto } from "@/api/system";
import { DetailRow } from "@/components/common/detail-card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useSystem } from "@/hooks/useSystem";
import { SystemCard, SystemFacts } from "./system-card";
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
            <Progress value={100 - freePercent(disk.freeBytes, disk.totalBytes)} aria-label="Used disk space" />
            <SystemFacts>
                <DetailRow label="Free">
                    {/* Traffic light: amber below 20 %, red below 10 %. */}
                    <span className={freeSpaceClassName(disk.freeBytes, disk.totalBytes)}>
                        {formatBytes(disk.freeBytes)} ({freePercent(disk.freeBytes, disk.totalBytes)} %)
                    </span>
                </DetailRow>
                <DetailRow label="Used">{formatBytes(usedBytes)}</DetailRow>
                <DetailRow label="Total">{formatBytes(disk.totalBytes)}</DetailRow>
                {/* Which disk this is, so it is clear what the numbers above measure. One list with
                    the sizes, so all values start at the same line. */}
                {disk.device && (
                    <DetailRow label="Device">
                        <DeviceName device={disk.device} />
                    </DetailRow>
                )}
                {disk.filesystem && <DetailRow label="Filesystem">{disk.filesystem}</DetailRow>}
                {/* On the Pi the pictures are a Docker volume: its folder on the Pi is what one finds when logged in. */}
                <DetailRow label="Folder">{disk.hostPath ?? disk.folder}</DetailRow>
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
                <DetailRow label="Members">{totalsLabel(pictures.members)}</DetailRow>
                <DetailRow label="Channels">{totalsLabel(pictures.channels)}</DetailRow>
                <DetailRow label="Highlights">{totalsLabel(pictures.highlights)}</DetailRow>
                <DetailRow label="Total">{totalsLabel(total)}</DetailRow>
                {/* Left behind when removing a replaced picture failed; nothing shows them any more. */}
                {pictures.unused.count > 0 && (
                    <DetailRow label="Unused">
                        <span className="text-warning">{totalsLabel(pictures.unused)}</span>
                    </DetailRow>
                )}
            </SystemFacts>
            <p className="text-sm text-muted-foreground">
                Video thumbnails and album covers load from YouTube and take no space on the Pi.
            </p>
        </SystemCard>
    );
}

function DatabaseCard({ database }: { database: SystemInfoDto["database"] }) {
    return (
        <SystemCard title="Database">
            <SystemFacts>
                <DetailRow label="Total">{formatBytes(database.bytes)}</DetailRow>
                {/* Largest first, with their indexes; the names are the tables of schema.ts. */}
                {database.tables.map((table) => (
                    <DetailRow key={table.name} label={table.name}>
                        {formatBytes(table.bytes)}
                    </DetailRow>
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
            <Skeleton className="h-44 rounded-xl" />
            <Skeleton className="h-56 rounded-xl" />
            <Skeleton className="h-72 rounded-xl" />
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
