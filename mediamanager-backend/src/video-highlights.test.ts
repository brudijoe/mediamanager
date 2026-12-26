import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { eq } from 'drizzle-orm';
import {
    artistsTable,
    keywordsTable,
    membersTable,
    videoHighlightMembersTable,
    videoHighlightsTable,
    videoMembersTable,
    videosTable,
} from './db/schema.js';
import app from './app.js';
import { resetTestDatabase, testDb } from './testing/test-database.js';

beforeEach(resetTestDatabase);

function jsonRequest(path: string, method: string, body: unknown) {
    return app.request(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
}

/**
 * One artist with two members and one video. Only Yujin is assigned to the video,
 * so only she may appear in its highlights.
 */
async function addVideoWithMembers() {
    const [artist] = await testDb.insert(artistsTable).values({ name: 'IVE' }).returning();
    const [yujin, wonyoung] = await testDb.insert(membersTable).values([
        { artistId: artist.id, name: 'Yujin' },
        { artistId: artist.id, name: 'Wonyoung' },
    ]).returning();
    const [video] = await testDb.insert(videosTable).values({ url: 'https://youtu.be/one' }).returning();
    await testDb.insert(videoMembersTable).values({ videoId: video.id, memberId: yujin.id });
    await testDb.insert(keywordsTable).values([{ name: 'funny' }, { name: 'cute' }]);
    return { video, yujin, wonyoung };
}

async function addHighlight(videoId: number, values: { memberIds?: number[]; keywords?: string[] } = {}) {
    const [highlight] = await testDb.insert(videoHighlightsTable).values({
        videoId,
        description: 'First laugh',
        positionSeconds: 30,
        endSeconds: null,
        keywords: values.keywords ?? [],
    }).returning();
    for (const memberId of values.memberIds ?? []) {
        await testDb.insert(videoHighlightMembersTable).values({ highlightId: highlight.id, memberId });
    }
    return highlight;
}

async function savedHighlights() {
    return testDb.select().from(videoHighlightsTable);
}

async function savedHighlightMemberIds(highlightId: number) {
    const rows = await testDb
        .select()
        .from(videoHighlightMembersTable)
        .where(eq(videoHighlightMembersTable.highlightId, highlightId));
    return rows.map((row) => row.memberId).sort();
}

describe('adding a highlight', () => {
    it('saves a highlight with its members and keywords', async () => {
        const { video, yujin } = await addVideoWithMembers();

        const response = await jsonRequest(`/videos/${video.id}/highlights`, 'POST', {
            description: '  First laugh  ',
            positionSeconds: 95,
            endSeconds: null,
            rating: null,
            // Duplicates are saved only once.
            memberIds: [yujin.id, yujin.id],
            keywords: ['funny', 'funny', 'cute'],
        });

        assert.equal(response.status, 201);
        const body = await response.json();
        assert.equal(body.description, 'First laugh');
        assert.equal(body.positionSeconds, 95);
        assert.deepEqual(body.keywords, ['funny', 'cute']);
        assert.deepEqual(body.members, [
            { id: yujin.id, name: 'Yujin', status: 'active', aliases: [], artistName: 'IVE' },
        ]);
        assert.deepEqual(await savedHighlightMemberIds(body.id), [yujin.id]);
    });

    it('shows the new highlight in the video list', async () => {
        const { video, yujin } = await addVideoWithMembers();
        await jsonRequest(`/videos/${video.id}/highlights`, 'POST', {
            description: 'First laugh',
            positionSeconds: 95,
            endSeconds: null,
            rating: null,
            memberIds: [yujin.id],
            keywords: ['funny'],
        });

        const response = await app.request('/videos');

        const { videos } = await response.json();
        assert.equal(videos[0].highlights.length, 1);
        assert.equal(videos[0].highlights[0].description, 'First laugh');
        assert.deepEqual(videos[0].highlights[0].members.map((member: { name: string }) => member.name), ['Yujin']);
    });

    it('answers 404 for an unknown video', async () => {
        const response = await jsonRequest('/videos/99/highlights', 'POST', {
            description: 'First laugh',
            positionSeconds: 95,
            endSeconds: null,
            rating: null,
            memberIds: [],
            keywords: [],
        });

        assert.equal(response.status, 404);
        assert.deepEqual(await savedHighlights(), []);
    });

    it('rejects a member who is not assigned to the video', async () => {
        const { video, wonyoung } = await addVideoWithMembers();

        const response = await jsonRequest(`/videos/${video.id}/highlights`, 'POST', {
            description: 'First laugh',
            positionSeconds: 95,
            endSeconds: null,
            rating: null,
            memberIds: [wonyoung.id],
            keywords: [],
        });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'Highlight members must be assigned to this video.' });
        assert.deepEqual(await savedHighlights(), []);
    });

    it('rejects an unknown keyword', async () => {
        const { video } = await addVideoWithMembers();

        const response = await jsonRequest(`/videos/${video.id}/highlights`, 'POST', {
            description: 'First laugh',
            positionSeconds: 95,
            endSeconds: null,
            rating: null,
            memberIds: [],
            keywords: ['funny', 'sleepy'],
        });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'Unknown keywords: sleepy.' });
        assert.deepEqual(await savedHighlights(), []);
    });

    it('stops at 100 highlights per video', async () => {
        const { video } = await addVideoWithMembers();
        await testDb.insert(videoHighlightsTable).values(
            Array.from({ length: 100 }, (_, index) => ({
                videoId: video.id,
                description: `Highlight ${index + 1}`,
                positionSeconds: index,
                endSeconds: null,
            })),
        );

        const response = await jsonRequest(`/videos/${video.id}/highlights`, 'POST', {
            description: 'One too many',
            positionSeconds: 500,
            endSeconds: null,
            rating: null,
            memberIds: [],
            keywords: [],
        });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'A video can have at most 100 highlights.' });
        assert.equal((await savedHighlights()).length, 100);
    });
});

describe('saving a scene', () => {
    it('saves start and end, and no description when it is blank', async () => {
        const { video, yujin } = await addVideoWithMembers();

        const response = await jsonRequest(`/videos/${video.id}/highlights`, 'POST', {
            description: '   ',
            positionSeconds: 565,
            endSeconds: 590,
            rating: null,
            memberIds: [yujin.id],
            keywords: ['funny'],
        });

        assert.equal(response.status, 201);
        const body = await response.json();
        assert.equal(body.description, null);
        assert.equal(body.positionSeconds, 565);
        assert.equal(body.endSeconds, 590);
        const [saved] = await savedHighlights();
        assert.equal(saved.description, null);
        assert.equal(saved.endSeconds, 590);
    });

    it('changes the end of a saved highlight', async () => {
        const { video } = await addVideoWithMembers();
        const highlight = await addHighlight(video.id);

        const response = await jsonRequest(`/videos/${video.id}/highlights/${highlight.id}`, 'PATCH', {
            description: 'First laugh',
            positionSeconds: 30,
            endSeconds: 45,
            rating: null,
            memberIds: [],
            keywords: [],
        });

        assert.equal(response.status, 200);
        const [saved] = await savedHighlights();
        assert.equal(saved.endSeconds, 45);
    });

    it('rejects an end that is not after the start', async () => {
        const { video } = await addVideoWithMembers();

        for (const endSeconds of [565, 500]) {
            const response = await jsonRequest(`/videos/${video.id}/highlights`, 'POST', {
                description: null,
                positionSeconds: 565,
                endSeconds,
                rating: null,
                memberIds: [],
                keywords: [],
            });
            assert.equal(response.status, 400, `end ${endSeconds}`);
        }
        assert.deepEqual(await savedHighlights(), []);
    });
});

describe('rating a highlight', () => {
    it('saves a rating from 1 to 10', async () => {
        const { video } = await addVideoWithMembers();

        const response = await jsonRequest(`/videos/${video.id}/highlights`, 'POST', {
            description: 'First laugh',
            positionSeconds: 30,
            endSeconds: null,
            rating: 9,
            memberIds: [],
            keywords: [],
        });

        assert.equal(response.status, 201);
        assert.equal((await response.json()).rating, 9);
        const [saved] = await savedHighlights();
        assert.equal(saved.rating, 9);
    });

    it('changes and removes the rating of a saved highlight', async () => {
        const { video } = await addVideoWithMembers();
        const highlight = await addHighlight(video.id);
        const details = { description: 'First laugh', positionSeconds: 30, endSeconds: null, memberIds: [], keywords: [] };

        await jsonRequest(`/videos/${video.id}/highlights/${highlight.id}`, 'PATCH', { ...details, rating: 7 });
        assert.equal((await savedHighlights())[0].rating, 7);

        await jsonRequest(`/videos/${video.id}/highlights/${highlight.id}`, 'PATCH', { ...details, rating: null });
        assert.equal((await savedHighlights())[0].rating, null);
    });

    it('rejects a rating outside 1 to 10, a fraction, or none sent', async () => {
        const { video } = await addVideoWithMembers();
        const details = { description: null, positionSeconds: 30, endSeconds: null, memberIds: [], keywords: [] };

        for (const rating of [0, 11, 7.5, undefined]) {
            const response = await jsonRequest(`/videos/${video.id}/highlights`, 'POST', { ...details, rating });
            assert.equal(response.status, 400, `rating ${rating}`);
        }
        assert.deepEqual(await savedHighlights(), []);
    });
});

describe('editing a highlight', () => {
    it('saves the new details and replaces the members', async () => {
        const { video, yujin, wonyoung } = await addVideoWithMembers();
        await testDb.insert(videoMembersTable).values({ videoId: video.id, memberId: wonyoung.id });
        const highlight = await addHighlight(video.id, { memberIds: [yujin.id], keywords: ['funny'] });

        const response = await jsonRequest(`/videos/${video.id}/highlights/${highlight.id}`, 'PATCH', {
            description: ' Second laugh ',
            positionSeconds: 120,
            endSeconds: null,
            rating: null,
            memberIds: [wonyoung.id],
            keywords: ['cute'],
        });

        assert.equal(response.status, 200);
        const body = await response.json();
        assert.equal(body.description, 'Second laugh');
        assert.deepEqual(body.members.map((member: { name: string }) => member.name), ['Wonyoung']);

        const [saved] = await savedHighlights();
        assert.equal(saved.description, 'Second laugh');
        assert.equal(saved.positionSeconds, 120);
        assert.deepEqual(saved.keywords, ['cute']);
        assert.deepEqual(await savedHighlightMemberIds(highlight.id), [wonyoung.id]);
    });

    it('removes all members when none are sent', async () => {
        const { video, yujin } = await addVideoWithMembers();
        const highlight = await addHighlight(video.id, { memberIds: [yujin.id] });

        const response = await jsonRequest(`/videos/${video.id}/highlights/${highlight.id}`, 'PATCH', {
            description: 'First laugh',
            positionSeconds: 30,
            endSeconds: null,
            rating: null,
            memberIds: [],
            keywords: [],
        });

        assert.equal(response.status, 200);
        assert.deepEqual(await savedHighlightMemberIds(highlight.id), []);
    });

    it('answers 404 for a highlight of another video', async () => {
        const { video } = await addVideoWithMembers();
        const [otherVideo] = await testDb.insert(videosTable).values({ url: 'https://youtu.be/two' }).returning();
        const highlight = await addHighlight(video.id);

        const response = await jsonRequest(`/videos/${otherVideo.id}/highlights/${highlight.id}`, 'PATCH', {
            description: 'Changed',
            positionSeconds: 30,
            endSeconds: null,
            rating: null,
            memberIds: [],
            keywords: [],
        });

        assert.equal(response.status, 404);
        assert.deepEqual(await response.json(), { error: 'Highlight not found.' });
        const [saved] = await savedHighlights();
        assert.equal(saved.description, 'First laugh');
    });

    it('answers 404 for an unknown video', async () => {
        const response = await jsonRequest('/videos/99/highlights/1', 'PATCH', {
            description: 'Changed',
            positionSeconds: 30,
            endSeconds: null,
            rating: null,
            memberIds: [],
            keywords: [],
        });

        assert.equal(response.status, 404);
        assert.deepEqual(await response.json(), { error: 'Video not found.' });
    });

    it('keeps the highlight unchanged when a member is not assigned to the video', async () => {
        const { video, yujin, wonyoung } = await addVideoWithMembers();
        const highlight = await addHighlight(video.id, { memberIds: [yujin.id] });

        const response = await jsonRequest(`/videos/${video.id}/highlights/${highlight.id}`, 'PATCH', {
            description: 'Changed',
            positionSeconds: 30,
            endSeconds: null,
            rating: null,
            memberIds: [wonyoung.id],
            keywords: [],
        });

        assert.equal(response.status, 400);
        const [saved] = await savedHighlights();
        assert.equal(saved.description, 'First laugh');
        assert.deepEqual(await savedHighlightMemberIds(highlight.id), [yujin.id]);
    });

    it('keeps the highlight unchanged for an unknown keyword', async () => {
        const { video } = await addVideoWithMembers();
        const highlight = await addHighlight(video.id, { keywords: ['funny'] });

        const response = await jsonRequest(`/videos/${video.id}/highlights/${highlight.id}`, 'PATCH', {
            description: 'Changed',
            positionSeconds: 30,
            endSeconds: null,
            rating: null,
            memberIds: [],
            keywords: ['sleepy'],
        });

        assert.equal(response.status, 400);
        const [saved] = await savedHighlights();
        assert.deepEqual(saved.keywords, ['funny']);
    });
});

describe('deleting a highlight', () => {
    it('deletes the highlight together with its member links', async () => {
        const { video, yujin } = await addVideoWithMembers();
        const highlight = await addHighlight(video.id, { memberIds: [yujin.id] });

        const response = await app.request(`/videos/${video.id}/highlights/${highlight.id}`, { method: 'DELETE' });

        assert.equal(response.status, 204);
        assert.deepEqual(await savedHighlights(), []);
        assert.deepEqual(await savedHighlightMemberIds(highlight.id), []);
        // The member herself stays: members are never deleted.
        const members = await testDb.select().from(membersTable);
        assert.equal(members.length, 2);
    });

    it('answers 404 for a highlight of another video', async () => {
        const { video } = await addVideoWithMembers();
        const [otherVideo] = await testDb.insert(videosTable).values({ url: 'https://youtu.be/two' }).returning();
        const highlight = await addHighlight(video.id);

        const response = await app.request(`/videos/${otherVideo.id}/highlights/${highlight.id}`, { method: 'DELETE' });

        assert.equal(response.status, 404);
        assert.equal((await savedHighlights()).length, 1);
    });

    it('deletes the highlights when their video is deleted', async () => {
        const { video, yujin } = await addVideoWithMembers();
        await addHighlight(video.id, { memberIds: [yujin.id] });

        const response = await app.request(`/videos/${video.id}`, { method: 'DELETE' });

        assert.equal(response.status, 204);
        assert.deepEqual(await savedHighlights(), []);
    });
});

describe('removing members from a video', () => {
    async function saveVideoMembers(videoId: number, artistId: number, memberIds: number[]) {
        const response = await jsonRequest(`/videos/${videoId}`, 'PATCH', {
            description: null,
            publishedAt: null,
            rating: null,
            skipped: false,
            status: 'watching',
            artistId,
            isCollaboration: false,
            memberIds,
            keywords: [],
        });
        assert.equal(response.status, 200);
    }

    it('takes them out of its highlights, which can still be edited', async () => {
        const { video, yujin, wonyoung } = await addVideoWithMembers();
        const highlight = await addHighlight(video.id, { memberIds: [yujin.id, wonyoung.id] });

        await saveVideoMembers(video.id, yujin.artistId, [wonyoung.id]);

        assert.deepEqual(await savedHighlightMemberIds(highlight.id), [wonyoung.id]);
        const response = await jsonRequest(`/videos/${video.id}/highlights/${highlight.id}`, 'PATCH', {
            description: 'First laugh',
            positionSeconds: 30,
            endSeconds: null,
            rating: 8,
            memberIds: [wonyoung.id],
            keywords: [],
        });
        assert.equal(response.status, 200);
    });

    it('also works without any member left, and leaves the highlights of other videos alone', async () => {
        const { video, yujin } = await addVideoWithMembers();
        const highlight = await addHighlight(video.id, { memberIds: [yujin.id] });
        const [otherVideo] = await testDb.insert(videosTable).values({ url: 'https://youtu.be/two' }).returning();
        const otherHighlight = await addHighlight(otherVideo.id, { memberIds: [yujin.id] });

        await saveVideoMembers(video.id, yujin.artistId, []);

        assert.deepEqual(await savedHighlightMemberIds(highlight.id), []);
        assert.deepEqual(await savedHighlightMemberIds(otherHighlight.id), [yujin.id]);
    });
});
