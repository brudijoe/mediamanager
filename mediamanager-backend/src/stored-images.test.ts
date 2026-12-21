import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, describe, it, type TestContext } from 'node:test';
import { eq } from 'drizzle-orm';
import app from './app.js';
import { artistsTable, membersTable, videoHighlightsTable, videosTable, youtubeChannelsTable } from './db/schema.js';
import { resetTestDatabase, testDb } from './testing/test-database.js';

// The first bytes of a PNG file are enough for the type check.
const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const jpegBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]);
// "RIFF", the size, "WEBP": what the extension sends.
const webpBytes = Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1');

let imagesDir: string;
let previousImagesDir: string | undefined;

before(async () => {
    previousImagesDir = process.env.IMAGES_DIR;
    imagesDir = await mkdtemp(path.join(tmpdir(), 'mediamanager-images-'));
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
});

function jsonRequest(requestPath: string, method: string, body: unknown) {
    return app.request(requestPath, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
}

async function storedFiles(kind: string): Promise<string[]> {
    try {
        return await readdir(path.join(imagesDir, kind));
    } catch {
        return [];
    }
}

/** Answers picture downloads with these bytes and counts them. */
function servePicture(t: TestContext, bytes: Buffer, headers: Record<string, string> = {}) {
    const downloads: string[] = [];
    t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
        downloads.push(String(input));
        return new Response(new Uint8Array(bytes), { headers });
    });
    return downloads;
}

async function addMember() {
    const [artist] = await testDb.insert(artistsTable).values({ name: 'tripleS' }).returning();
    const [member] = await testDb.insert(membersTable).values({ artistId: artist.id, name: 'SooMin' }).returning();
    return member;
}

async function findMember(id: number) {
    const [member] = await testDb.select().from(membersTable).where(eq(membersTable.id, id));
    return member;
}

describe('member pictures', () => {
    it('downloads the picture once, keeps it and serves it', async (t) => {
        const downloads = servePicture(t, pngBytes);
        const member = await addMember();

        const response = await jsonRequest(`/members/${member.id}`, 'PATCH', {
            name: 'SooMin',
            imageSourceUrl: 'https://kprofiles.com/soomin.png',
        });

        assert.equal(response.status, 200);
        const saved = await findMember(member.id);
        assert.equal(saved.imageSourceUrl, 'https://kprofiles.com/soomin.png');
        assert.match(saved.imageFile ?? '', /^members\/[0-9a-f-]{36}\.png$/);
        assert.deepEqual(downloads, ['https://kprofiles.com/soomin.png']);

        const picture = await app.request(`/images/${saved.imageFile}`);
        assert.equal(picture.status, 200);
        assert.equal(picture.headers.get('content-type'), 'image/png');
        assert.deepEqual(Buffer.from(await picture.arrayBuffer()), pngBytes);
    });

    it('does not download the same link again when the member is saved', async (t) => {
        const downloads = servePicture(t, pngBytes);
        const member = await addMember();
        const body = { name: 'SooMin', imageSourceUrl: 'https://kprofiles.com/soomin.png' };

        await jsonRequest(`/members/${member.id}`, 'PATCH', body);
        const firstFile = (await findMember(member.id)).imageFile;
        await jsonRequest(`/members/${member.id}`, 'PATCH', { ...body, aliases: ['Soo'] });

        assert.equal(downloads.length, 1);
        assert.equal((await findMember(member.id)).imageFile, firstFile);
    });

    it('replaces the old picture file when the link changes', async (t) => {
        servePicture(t, jpegBytes);
        const member = await addMember();

        await jsonRequest(`/members/${member.id}`, 'PATCH', { name: 'SooMin', imageSourceUrl: 'https://kprofiles.com/old.jpg' });
        await jsonRequest(`/members/${member.id}`, 'PATCH', { name: 'SooMin', imageSourceUrl: 'https://kprofiles.com/new.jpg' });

        const saved = await findMember(member.id);
        assert.deepEqual(await storedFiles('members'), [path.basename(saved.imageFile!)]);
    });

    it('keeps the picture when the update leaves out the link and removes it for null', async (t) => {
        servePicture(t, pngBytes);
        const member = await addMember();
        await jsonRequest(`/members/${member.id}`, 'PATCH', { name: 'SooMin', imageSourceUrl: 'https://kprofiles.com/soomin.png' });

        await jsonRequest(`/members/${member.id}`, 'PATCH', { name: 'SooMin' });
        assert.notEqual((await findMember(member.id)).imageFile, null);

        await jsonRequest(`/members/${member.id}`, 'PATCH', { name: 'SooMin', imageSourceUrl: null });
        const saved = await findMember(member.id);
        assert.equal(saved.imageFile, null);
        assert.equal(saved.imageSourceUrl, null);
        assert.deepEqual(await storedFiles('members'), []);
    });

    it('stores the focus of the picture and keeps it when the update leaves it out', async (t) => {
        servePicture(t, pngBytes);
        const member = await addMember();
        const body = { name: 'SooMin', imageSourceUrl: 'https://kprofiles.com/soomin.png' };
        await jsonRequest(`/members/${member.id}`, 'PATCH', body);
        assert.equal((await findMember(member.id)).imageFocusY, 25);

        const response = await jsonRequest(`/members/${member.id}`, 'PATCH', { ...body, imageFocusX: 40, imageFocusY: 10 });
        assert.equal(response.status, 200);
        await jsonRequest(`/members/${member.id}`, 'PATCH', body);

        const saved = await findMember(member.id);
        assert.deepEqual([saved.imageFocusX, saved.imageFocusY], [40, 10]);
    });

    it('resets the focus for a new picture', async (t) => {
        servePicture(t, pngBytes);
        const member = await addMember();
        await jsonRequest(`/members/${member.id}`, 'PATCH', {
            name: 'SooMin',
            imageSourceUrl: 'https://kprofiles.com/old.png',
            imageFocusX: 0,
            imageFocusY: 0,
        });

        await jsonRequest(`/members/${member.id}`, 'PATCH', { name: 'SooMin', imageSourceUrl: 'https://kprofiles.com/new.png' });

        const saved = await findMember(member.id);
        assert.deepEqual([saved.imageFocusX, saved.imageFocusY], [50, 25]);
    });

    it('rejects a focus outside 0 to 100', async () => {
        const member = await addMember();

        const response = await jsonRequest(`/members/${member.id}`, 'PATCH', { name: 'SooMin', imageFocusY: 101 });

        assert.equal(response.status, 400);
        assert.equal((await findMember(member.id)).imageFocusY, 25);
    });

    it('rejects a link that is not a picture and changes nothing', async (t) => {
        servePicture(t, Buffer.from('<!doctype html><title>Not found</title>'), { 'Content-Type': 'image/jpeg' });
        const member = await addMember();

        const response = await jsonRequest(`/members/${member.id}`, 'PATCH', {
            name: 'Renamed',
            imageSourceUrl: 'https://kprofiles.com/soomin',
        });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'This link does not lead to a JPEG, PNG, WebP or GIF picture.' });
        assert.equal((await findMember(member.id)).name, 'SooMin');
        assert.deepEqual(await storedFiles('members'), []);
    });

    it('rejects a picture larger than 5 MB', async (t) => {
        servePicture(t, pngBytes, { 'Content-Length': String(6 * 1024 * 1024) });
        const member = await addMember();

        const response = await jsonRequest(`/members/${member.id}`, 'PATCH', {
            name: 'SooMin',
            imageSourceUrl: 'https://kprofiles.com/huge.png',
        });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'The picture is larger than 5 MB.' });
    });

    it('rejects a link that is not http or https', async () => {
        const member = await addMember();

        const response = await jsonRequest(`/members/${member.id}`, 'PATCH', {
            name: 'SooMin',
            imageSourceUrl: 'file:///etc/passwd',
        });

        assert.equal(response.status, 400);
        assert.equal((await findMember(member.id)).imageFile, null);
    });

    it('stores the picture of a new member', async (t) => {
        servePicture(t, pngBytes);
        const [artist] = await testDb.insert(artistsTable).values({ name: 'tripleS' }).returning();

        const response = await jsonRequest(`/artists/${artist.id}/members`, 'POST', {
            name: 'SooMin',
            imageSourceUrl: 'https://kprofiles.com/soomin.png',
        });

        assert.equal(response.status, 201);
        const member = await response.json() as { imageFile: string | null };
        assert.match(member.imageFile ?? '', /^members\//);
    });
});

describe('channel pictures', () => {
    function serveChannel(t: TestContext) {
        process.env.YOUTUBE_API_KEY = 'test-api-key';
        t.after(() => {
            delete process.env.YOUTUBE_API_KEY;
        });
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            const url = new URL(String(input));
            if (url.hostname === 'www.googleapis.com') {
                return Response.json({ items: [{ snippet: {
                    title: 'tripleS official',
                    thumbnails: { medium: { url: 'https://yt3.ggpht.com/triples' } },
                } }] });
            }
            return new Response(new Uint8Array(jpegBytes));
        });
    }

    async function addChannel() {
        const [artist] = await testDb.insert(artistsTable).values({ name: 'tripleS' }).returning();
        const response = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', {
            url: 'https://www.youtube.com/@triplescosmos',
            type: 'official',
        });
        return await response.json() as { id: number; imageFile: string | null };
    }

    it('stores the channel picture from the YouTube Data API', async (t) => {
        serveChannel(t);

        const channel = await addChannel();

        assert.match(channel.imageFile ?? '', /^channels\/[0-9a-f-]{36}\.jpg$/);
        assert.equal((await app.request(`/images/${channel.imageFile}`)).status, 200);
    });

    it('fetches the picture again on save and removes the old one', async (t) => {
        serveChannel(t);
        const channel = await addChannel();

        await jsonRequest(`/artists/youtube-channels/${channel.id}`, 'PATCH', { url: 'https://www.youtube.com/@triplescosmos', type: 'official' });

        const [saved] = await testDb.select().from(youtubeChannelsTable).where(eq(youtubeChannelsTable.id, channel.id));
        assert.notEqual(saved.imageFile, channel.imageFile);
        assert.deepEqual(await storedFiles('channels'), [path.basename(saved.imageFile!)]);
    });

    it('removes the picture together with the channel', async (t) => {
        serveChannel(t);
        const channel = await addChannel();

        await app.request(`/artists/youtube-channels/${channel.id}`, { method: 'DELETE' });

        assert.deepEqual(await storedFiles('channels'), []);
    });
});

describe('serving pictures', () => {
    it('answers 404 for unknown files and for paths outside the pictures folder', async () => {
        assert.equal((await app.request('/images/members/00000000-0000-0000-0000-000000000000.png')).status, 404);
        assert.equal((await app.request('/images/members/..%2F..%2Fpackage.json')).status, 404);
        assert.equal((await app.request('/images/videos/00000000-0000-0000-0000-000000000000.png')).status, 404);
    });
});

describe('highlight pictures', () => {
    async function addHighlight() {
        const [video] = await testDb.insert(videosTable).values({ url: 'https://youtu.be/one' }).returning();
        const [highlight] = await testDb.insert(videoHighlightsTable).values({ videoId: video.id, positionSeconds: 30 }).returning();
        return { video, highlight };
    }

    function sendPicture(videoId: number, highlightId: number, bytes: Buffer) {
        return jsonRequest(`/videos/${videoId}/highlights/${highlightId}/image`, 'PUT', { image: bytes.toString('base64') });
    }

    async function findHighlight(id: number) {
        const [highlight] = await testDb.select().from(videoHighlightsTable).where(eq(videoHighlightsTable.id, id));
        return highlight;
    }

    it('keeps the frame, serves it and lists it with the video', async () => {
        const { video, highlight } = await addHighlight();

        const response = await sendPicture(video.id, highlight.id, webpBytes);

        assert.equal(response.status, 200);
        const { imageFile } = await response.json() as { imageFile: string };
        assert.match(imageFile, /^highlights\/[0-9a-f-]{36}\.webp$/);
        assert.equal((await findHighlight(highlight.id)).imageFile, imageFile);

        const served = await app.request(`/images/${imageFile}`);
        assert.equal(served.status, 200);
        assert.equal(served.headers.get('Content-Type'), 'image/webp');

        const listed = await (await app.request('/videos')).json() as { videos: { highlights: { imageFile: string | null }[] }[] };
        assert.equal(listed.videos[0].highlights[0].imageFile, imageFile);
    });

    it('replaces the old frame', async () => {
        const { video, highlight } = await addHighlight();
        await sendPicture(video.id, highlight.id, webpBytes);

        await sendPicture(video.id, highlight.id, jpegBytes);

        const saved = await findHighlight(highlight.id);
        assert.match(saved.imageFile!, /\.jpg$/);
        assert.deepEqual(await storedFiles('highlights'), [path.basename(saved.imageFile!)]);
    });

    it('rejects bytes that are no picture and text that is no base64', async () => {
        const { video, highlight } = await addHighlight();

        assert.equal((await sendPicture(video.id, highlight.id, Buffer.from('<html>'))).status, 400);
        const notBase64 = await jsonRequest(`/videos/${video.id}/highlights/${highlight.id}/image`, 'PUT', { image: 'data:image/webp;base64,UklGRg==' });
        assert.equal(notBase64.status, 400);

        assert.equal((await findHighlight(highlight.id)).imageFile, null);
        assert.deepEqual(await storedFiles('highlights'), []);
    });

    it('answers 404 for a highlight of another video and keeps no file', async () => {
        const { highlight } = await addHighlight();
        const [otherVideo] = await testDb.insert(videosTable).values({ url: 'https://youtu.be/two' }).returning();

        const response = await sendPicture(otherVideo.id, highlight.id, webpBytes);

        assert.equal(response.status, 404);
        assert.deepEqual(await storedFiles('highlights'), []);
    });

    it('accepts a frame larger than the usual body limit', async () => {
        const { video, highlight } = await addHighlight();
        // About 200 KB as base64: twice the limit of every other route.
        const largeFrame = Buffer.concat([webpBytes, Buffer.alloc(150 * 1024)]);

        const response = await sendPicture(video.id, highlight.id, largeFrame);

        assert.equal(response.status, 200);
    });

    it('removes the frame together with the highlight', async () => {
        const { video, highlight } = await addHighlight();
        await sendPicture(video.id, highlight.id, webpBytes);

        await app.request(`/videos/${video.id}/highlights/${highlight.id}`, { method: 'DELETE' });

        assert.deepEqual(await storedFiles('highlights'), []);
    });

    it('remembers that no frames of a video can be taken, until one is saved after all', async () => {
        const { video, highlight } = await addHighlight();

        const marked = await app.request(`/videos/${video.id}/frames-blocked`, { method: 'PUT' });

        assert.equal(marked.status, 204);
        const listed = await (await app.request('/videos')).json() as { videos: { framesBlocked: boolean }[] };
        assert.equal(listed.videos[0].framesBlocked, true);

        await sendPicture(video.id, highlight.id, webpBytes);

        const [saved] = await testDb.select().from(videosTable).where(eq(videosTable.id, video.id));
        assert.equal(saved.framesBlocked, false);
    });

    it('answers 404 when marking the frames of an unknown video', async () => {
        assert.equal((await app.request('/videos/999/frames-blocked', { method: 'PUT' })).status, 404);
        assert.equal((await app.request('/videos/abc/frames-blocked', { method: 'PUT' })).status, 404);
    });

    it('removes the frames together with the video', async () => {
        const { video, highlight } = await addHighlight();
        await sendPicture(video.id, highlight.id, webpBytes);

        await app.request(`/videos/${video.id}`, { method: 'DELETE' });

        assert.deepEqual(await storedFiles('highlights'), []);
    });
});
