import { readFile, statfs } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Hono } from 'hono';
import { isNotNull, sql } from 'drizzle-orm';
import { db } from './db/index.js';
import { backupsTable, entertainmentChannelsTable, membersTable, videoHighlightsTable, youtubeChannelsTable } from './db/schema.js';
import { getImagesDir, imageKinds, listStoredImages, type ImageKind } from './lib/images.js';

// What the System page shows about the Pi, so nobody has to log in there to check it.
// Everything is read from inside the container: the images folder is a volume on the Pi's
// disk, and Node reports the host's memory, load and uptime.

/** The Raspberry Pi's CPU temperature in millidegrees, e.g. "48312". */
export const CPU_TEMPERATURE_FILE = '/sys/class/thermal/thermal_zone0/temp';

type FileTotals = { count: number; bytes: number };

/** The CPU temperature in °C with one decimal, or null where there is none (Windows, a laptop without the file). */
export async function readCpuTemperature(file = CPU_TEMPERATURE_FILE): Promise<number | null> {
    let text: string;
    try {
        text = await readFile(file, 'utf8');
    } catch {
        return null;
    }
    const millidegrees = Number(text.trim());
    if (!Number.isFinite(millidegrees)) {
        return null;
    }
    return Math.round(millidegrees / 100) / 10;
}

/** The mounts of this process, one line each (Linux only). */
export const MOUNT_INFO_FILE = '/proc/self/mountinfo';

/** Where a folder is mounted from, as /proc/self/mountinfo tells it. */
export type Mount = {
    /** The folder the mount sits at inside the container, e.g. "/app/data/images". */
    mountPoint: string;
    /** The device, e.g. "/dev/sda2" (USB drive) or "/dev/mmcblk0p2" (SD card). */
    device: string;
    /** E.g. "ext4". */
    filesystem: string;
    /** The folder on the host for a Docker volume or bind mount, e.g. "/var/lib/docker/volumes/…/_data"; null for a whole disk. */
    hostPath: string | null;
};

/** mountinfo writes spaces and other special characters as octal escapes, e.g. "\\040". */
function unescapeMountPath(value: string): string {
    return value.replace(/\\([0-7]{3})/g, (_match, octal: string) => String.fromCharCode(parseInt(octal, 8)));
}

/**
 * The mount that holds a folder: the one with the longest mount point the folder lies in.
 * Each line reads "id parent major:minor root mountPoint options [optional…] - type source superOptions".
 */
export function findMount(mountInfo: string, folder: string): Mount | null {
    let best: Mount | null = null;
    for (const line of mountInfo.split('\n')) {
        const [before, after] = line.split(' - ');
        if (!after) {
            continue;
        }
        const fields = before.split(' ');
        const [filesystem, device] = after.split(' ');
        const root = unescapeMountPath(fields[3]);
        const mountPoint = unescapeMountPath(fields[4]);
        const contains = mountPoint === '/' || folder === mountPoint || folder.startsWith(`${mountPoint}/`);
        if (!contains || (best && best.mountPoint.length >= mountPoint.length)) {
            continue;
        }
        let hostPath: string | null = null;
        if (root !== '/') {
            hostPath = root;
        }
        best = { mountPoint, device, filesystem, hostPath };
    }
    return best;
}

/**
 * Which disk a folder lies on. Linux reads it from /proc/self/mountinfo; elsewhere (development
 * on Windows) only the drive is known, e.g. "C:\\".
 */
export async function readMount(folder: string, file = MOUNT_INFO_FILE): Promise<Mount | null> {
    let mountInfo: string;
    try {
        mountInfo = await readFile(file, 'utf8');
    } catch {
        const drive = path.parse(folder).root;
        return { mountPoint: drive, device: drive, filesystem: '', hostPath: null };
    }
    return findMount(mountInfo, folder);
}

/**
 * Size and free space of the disk that holds the pictures, and which disk that is. On the Pi that
 * is the SD card or SSD; in development, where the folder may not exist yet, the disk of the
 * working directory.
 */
async function readDisk() {
    let folder = getImagesDir();
    let stats;
    try {
        stats = await statfs(folder);
    } catch {
        folder = process.cwd();
        stats = await statfs(folder);
    }
    const mount = await readMount(folder);
    return {
        // bavail, not bfree: the blocks reserved for root are of no use to the backend.
        totalBytes: stats.blocks * stats.bsize,
        freeBytes: stats.bavail * stats.bsize,
        folder,
        device: mount?.device ?? null,
        filesystem: mount?.filesystem || null,
        hostPath: mount?.hostPath ?? null,
    };
}

/** The picture files the database still points to. */
async function readUsedImageFiles(): Promise<Set<string>> {
    const [members, channels, entertainmentChannels, highlights] = await Promise.all([
        db.select({ file: membersTable.imageFile }).from(membersTable).where(isNotNull(membersTable.imageFile)),
        db.select({ file: youtubeChannelsTable.imageFile }).from(youtubeChannelsTable).where(isNotNull(youtubeChannelsTable.imageFile)),
        db.select({ file: entertainmentChannelsTable.imageFile }).from(entertainmentChannelsTable).where(isNotNull(entertainmentChannelsTable.imageFile)),
        db.select({ file: videoHighlightsTable.imageFile }).from(videoHighlightsTable).where(isNotNull(videoHighlightsTable.imageFile)),
    ]);
    const used = new Set<string>();
    for (const row of [...members, ...channels, ...entertainmentChannels, ...highlights]) {
        if (row.file) {
            used.add(row.file);
        }
    }
    return used;
}

/**
 * Pictures per folder, plus the files no member, channel or highlight uses any more. Those are
 * left behind when removing a replaced picture failed (removeImage only logs it).
 */
async function readPictures() {
    const [files, used] = await Promise.all([listStoredImages(), readUsedImageFiles()]);
    const kinds = {} as Record<ImageKind, FileTotals>;
    for (const kind of imageKinds) {
        kinds[kind] = { count: 0, bytes: 0 };
    }
    const unused: FileTotals = { count: 0, bytes: 0 };

    for (const file of files) {
        kinds[file.kind].count += 1;
        kinds[file.kind].bytes += file.bytes;
        if (!used.has(file.file)) {
            unused.count += 1;
            unused.bytes += file.bytes;
        }
    }
    return { ...kinds, unused };
}

/** The database's size and its tables, largest first. Sizes include indexes. */
async function readDatabase() {
    const size = await db.execute<{ bytes: string | number }>(sql`select pg_database_size(current_database()) as bytes`);
    const tables = await db.execute<{ name: string; bytes: string | number }>(sql`
        select c.relname as name, pg_total_relation_size(c.oid) as bytes
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r'
        order by bytes desc, name
    `);
    // pg returns bigint as a string.
    return {
        bytes: Number(size.rows[0].bytes),
        tables: tables.rows.map((row) => ({ name: row.name, bytes: Number(row.bytes) })),
    };
}

function readHost(cpuTemperatureCelsius: number | null) {
    const [oneMinute, fiveMinutes, fifteenMinutes] = os.loadavg();
    return {
        uptimeSeconds: Math.round(os.uptime()),
        cpuCount: os.availableParallelism(),
        loadAverage: { oneMinute, fiveMinutes, fifteenMinutes },
        // freemem() is the memory available for new programs (MemAvailable), not only the unused part.
        memory: { totalBytes: os.totalmem(), availableBytes: os.freemem() },
        cpuTemperatureCelsius,
    };
}

const app = new Hono();

// invoke-backup.ps1 on the PC calls this once the dump and the pictures are saved there. The PC
// reports it, not the Pi, because only the PC knows that the backup arrived whole (ADR 0030).
// GET /health returns the newest, so the header's status dot can warn on every page.
app.post('/backups', async (context) => {
    // Set here rather than by the database's now(), so the time is UTC whatever the database's time zone.
    const [backup] = await db.insert(backupsTable).values({ finishedAt: new Date() }).returning();
    return context.json({ finishedAt: backup.finishedAt.toISOString() }, 201);
});

app.get('/', async (context) => {
    const [disk, pictures, database, cpuTemperature] = await Promise.all([
        readDisk(),
        readPictures(),
        readDatabase(),
        readCpuTemperature(),
    ]);

    return context.json({
        measuredAt: new Date().toISOString(),
        host: readHost(cpuTemperature),
        disk,
        pictures,
        database,
    });
});

export default app;
