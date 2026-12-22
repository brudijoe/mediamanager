import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import app from './app.js';
import { artistsTable, backupsTable, membersTable, videoHighlightsTable, videosTable } from './db/schema.js';
import { findMount, readCpuTemperature, readMount } from './system.js';
import { resetTestDatabase, testDb } from './testing/test-database.js';

const memberFile = 'members/11111111-1111-1111-1111-111111111111.jpg';
const highlightFile = 'highlights/22222222-2222-2222-2222-222222222222.webp';
// Left behind when removing a replaced picture failed: no row points to it any more.
const unusedFile = 'highlights/33333333-3333-3333-3333-333333333333.webp';

let imagesDir: string;
let previousImagesDir: string | undefined;

before(async () => {
    previousImagesDir = process.env.IMAGES_DIR;
    imagesDir = await mkdtemp(path.join(tmpdir(), 'mediamanager-system-'));
    process.env.IMAGES_DIR = imagesDir;
});

after(async () => {
    if (previousImagesDir === undefined) {
        delete process.env.IMAGES_DIR;
    } else {
        process.env.IMAGES_DIR = previousImagesDir;
    }
    await rm(imagesDir, { recursive: true, force: true });
});

beforeEach(async () => {
    await resetTestDatabase();
    await rm(imagesDir, { recursive: true, force: true });
    await mkdir(imagesDir, { recursive: true });
});

async function storeFile(file: string, bytes: number) {
    const fullPath = path.join(imagesDir, file);
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, Buffer.alloc(bytes));
}

describe('GET /system', () => {
    it('counts the stored pictures per folder and finds unused ones', async () => {
        const [artist] = await testDb.insert(artistsTable).values({ name: 'tripleS' }).returning();
        await testDb.insert(membersTable).values({ artistId: artist.id, name: 'SooMin', imageFile: memberFile });
        const [video] = await testDb.insert(videosTable).values({ url: 'https://youtu.be/one' }).returning();
        await testDb.insert(videoHighlightsTable).values({ videoId: video.id, positionSeconds: 30, imageFile: highlightFile });
        await storeFile(memberFile, 100);
        await storeFile(highlightFile, 2000);
        await storeFile(unusedFile, 500);
        // Half-written files and foreign files are no pictures of the app.
        await storeFile(`${highlightFile}.partial`, 999);
        await storeFile('highlights/notes.txt', 999);

        const response = await app.request('/system');

        assert.equal(response.status, 200);
        const body = await response.json();
        assert.deepEqual(body.pictures, {
            members: { count: 1, bytes: 100 },
            channels: { count: 0, bytes: 0 },
            highlights: { count: 2, bytes: 2500 },
            unused: { count: 1, bytes: 500 },
        });
    });

    it('reports no pictures while the folders do not exist yet', async () => {
        const response = await app.request('/system');

        const body = await response.json();
        assert.deepEqual(body.pictures.members, { count: 0, bytes: 0 });
        assert.deepEqual(body.pictures.unused, { count: 0, bytes: 0 });
    });

    it('reports the disk, the database and the host', async () => {
        const response = await app.request('/system');

        const body = await response.json();
        assert.ok(body.disk.totalBytes > 0);
        assert.ok(body.disk.freeBytes <= body.disk.totalBytes);
        assert.equal(body.disk.folder, imagesDir);
        assert.ok(body.disk.device);
        assert.ok(body.database.bytes > 0);
        const tableNames = body.database.tables.map((table: { name: string }) => table.name);
        assert.ok(tableNames.includes('videos'));
        assert.ok(body.host.memory.totalBytes > 0);
        assert.ok(body.host.cpuCount > 0);
        assert.equal(typeof body.host.loadAverage.oneMinute, 'number');
        assert.ok(Date.parse(body.measuredAt) > 0);
    });

    it('still reports the disk when the images folder is missing', async () => {
        await rm(imagesDir, { recursive: true, force: true });

        const response = await app.request('/system');

        assert.equal(response.status, 200);
        const body = await response.json();
        assert.ok(body.disk.totalBytes > 0);
    });
});

describe('readCpuTemperature', () => {
    it('reads millidegrees as °C with one decimal', async () => {
        const file = path.join(imagesDir, 'temp');
        await writeFile(file, '48312\n');

        assert.equal(await readCpuTemperature(file), 48.3);
    });

    it('returns null without a temperature', async () => {
        const file = path.join(imagesDir, 'temp');
        await writeFile(file, 'unknown');

        assert.equal(await readCpuTemperature(file), null);
        assert.equal(await readCpuTemperature(path.join(imagesDir, 'missing')), null);
    });
});

// What /proc/self/mountinfo says inside the backend container on the Pi: the root of the
// container, and the images volume on the Pi's SSD.
const piMountInfo = [
    '612 534 0:52 / / rw,relatime master:303 - overlay overlay rw,lowerdir=/var/lib/docker/overlay2/l/ABC',
    '613 612 0:55 / /proc rw,nosuid,nodev,noexec,relatime - proc proc rw',
    '640 612 8:2 /var/lib/docker/volumes/mediamanager-images/_data /app/data/images rw,relatime - ext4 /dev/sda2 rw',
    '641 612 8:2 /var/lib/docker/containers/abc/hosts /etc/hosts rw,relatime - ext4 /dev/sda2 rw',
    '',
].join('\n');

describe('findMount', () => {
    it('finds the volume a folder lies in, with its device and the folder on the Pi', () => {
        assert.deepEqual(findMount(piMountInfo, '/app/data/images'), {
            mountPoint: '/app/data/images',
            device: '/dev/sda2',
            filesystem: 'ext4',
            hostPath: '/var/lib/docker/volumes/mediamanager-images/_data',
        });
    });

    it('falls back to the mount above a folder, e.g. the container itself', () => {
        assert.equal(findMount(piMountInfo, '/app')?.device, 'overlay');
        // Only a whole folder name counts: "/app/data/images2" is not inside the volume.
        assert.equal(findMount(piMountInfo, '/app/data/images2')?.mountPoint, '/');
    });

    it('reads escaped spaces in paths', () => {
        const mountInfo = '1 0 8:1 / /mnt/my\\040disk rw - ext4 /dev/sdb1 rw';

        assert.equal(findMount(mountInfo, '/mnt/my disk/images')?.device, '/dev/sdb1');
    });
});

describe('readMount', () => {
    it('names only the drive where there is no mountinfo (Windows)', async () => {
        const mount = await readMount('C:\\Users\\me\\data\\images', path.join(imagesDir, 'missing'));

        assert.equal(mount?.filesystem, '');
        assert.equal(mount?.hostPath, null);
    });

    it('reads the mountinfo file on Linux', async () => {
        const file = path.join(imagesDir, 'mountinfo');
        await writeFile(file, piMountInfo);

        const mount = await readMount('/app/data/images', file);

        assert.equal(mount?.device, '/dev/sda2');
    });
});

describe('POST /system/backups', () => {
    it('records a finished backup, which the health check then returns', async () => {
        await testDb.insert(backupsTable).values({ finishedAt: new Date('2026-12-20T07:00:00.000Z') });

        const before = Date.now();
        const response = await app.request('/system/backups', { method: 'POST' });

        assert.equal(response.status, 201);
        const { finishedAt } = await response.json();
        assert.ok(Date.parse(finishedAt) >= before - 1000);
        const health = await (await app.request('/health')).json();
        assert.equal(health.lastBackupAt, finishedAt);
    });
});
