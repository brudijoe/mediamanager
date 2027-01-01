import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { eq } from 'drizzle-orm';
import { entertainmentChannelsTable, keywordsTable, videosTable, videoHighlightsTable } from './db/schema.js';
import app from './app.js';
import { ensureKeywords } from './keywords.js';
import { DEFAULT_KEYWORDS } from './lib/keywords.js';
import { resetTestDatabase, testDb } from './testing/test-database.js';

beforeEach(resetTestDatabase);

function jsonRequest(path: string, method: string, body: unknown) {
    return app.request(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
}

async function addKeywords(...names: string[]) {
    return testDb.insert(keywordsTable).values(names.map((name) => ({ name }))).returning();
}

async function addVideo(url: string, keywords: string[]) {
    const [video] = await testDb.insert(videosTable).values({ url, keywords }).returning();
    return video;
}

async function addHighlight(videoId: number, keywords: string[]) {
    const [highlight] = await testDb
        .insert(videoHighlightsTable)
        .values({ videoId, description: 'Highlight', positionSeconds: 10, keywords })
        .returning();
    return highlight;
}

// Sorted in JavaScript, so the expected lists can use .sort() as well.
async function keywordNames() {
    const keywords = await testDb.select().from(keywordsTable);
    return keywords.map((keyword) => keyword.name).sort();
}

describe('keywords API', () => {
    it('lists keywords with their usage', async () => {
        await addKeywords('cute', 'funny');
        const firstVideo = await addVideo('https://youtu.be/one', ['funny']);
        const secondVideo = await addVideo('https://youtu.be/two', []);
        const highlight = await addHighlight(secondVideo.id, ['funny']);

        const response = await app.request('/keywords');

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
            keywords: [
                {
                    id: 1, name: 'cute', groups: ['artists'], videoCount: 0, highlightCount: 0,
                    usage: [{ group: 'artists', videoIds: [], highlightIds: [], rating: null }],
                },
                {
                    id: 2, name: 'funny', groups: ['artists'], videoCount: 2, highlightCount: 1,
                    usage: [{ group: 'artists', videoIds: [firstVideo.id, secondVideo.id], highlightIds: [highlight.id], rating: null }],
                },
            ],
        });
    });

    it('tells a topic from a keyword by the channel of the video', async () => {
        await testDb.insert(keywordsTable).values({ name: 'games', groups: ['artists', 'topics'] });
        await testDb.insert(entertainmentChannelsTable).values({ name: 'BeHaind', url: 'https://www.youtube.com/@BeHaind', youtubeChannelId: 'UCshow' });
        const [show] = await testDb.insert(videosTable).values({ url: 'https://youtu.be/show', channelId: 'UCshow', keywords: ['games'] }).returning();
        const other = await addVideo('https://youtu.be/other', ['games']);

        const { keywords } = await (await app.request('/keywords')).json();

        assert.deepEqual(keywords[0].usage, [
            { group: 'artists', videoIds: [other.id], highlightIds: [], rating: null },
            { group: 'topics', videoIds: [show.id], highlightIds: [], rating: null },
        ]);
    });

    it('creates a keyword with a cleaned up name', async () => {
        const response = await jsonRequest('/keywords', 'POST', { name: '  Bickering ', groups: ['topics', 'artists', 'topics'] });

        assert.equal(response.status, 201);
        assert.deepEqual(await response.json(), {
            id: 1, name: 'bickering', groups: ['artists', 'topics'], videoCount: 0, highlightCount: 0,
            usage: [{ group: 'artists', videoIds: [], highlightIds: [], rating: null }, { group: 'topics', videoIds: [], highlightIds: [], rating: null }],
        });
        assert.deepEqual(await keywordNames(), ['bickering']);
    });

    it('rejects an empty keyword', async () => {
        const response = await jsonRequest('/keywords', 'POST', { name: '  ', groups: ['artists'] });

        assert.equal(response.status, 400);
        assert.deepEqual(await keywordNames(), []);
    });

    it('rejects a keyword without a group or with an unknown one', async () => {
        for (const groups of [[], ['music']]) {
            const response = await jsonRequest('/keywords', 'POST', { name: 'movies', groups });
            assert.equal(response.status, 400);
        }
        assert.deepEqual(await keywordNames(), []);
    });

    it('changes the groups of a keyword, and videos keep it', async () => {
        const [funny] = await addKeywords('funny');
        const video = await addVideo('https://youtu.be/one', ['funny']);

        const response = await jsonRequest(`/keywords/${funny.id}`, 'PATCH', { name: 'funny', groups: ['entertainment-highlights'] });

        assert.equal(response.status, 200);
        const [savedKeyword] = await testDb.select().from(keywordsTable);
        assert.deepEqual(savedKeyword.groups, ['entertainment-highlights']);
        const [savedVideo] = await testDb.select().from(videosTable).where(eq(videosTable.id, video.id));
        assert.deepEqual(savedVideo.keywords, ['funny']);
    });

    it('rejects a keyword that already exists', async () => {
        await addKeywords('funny');

        const response = await jsonRequest('/keywords', 'POST', { name: 'Funny', groups: ['artists'] });

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), { error: 'The keyword "funny" already exists.' });
        assert.deepEqual(await keywordNames(), ['funny']);
    });

    it('renames a keyword on the keyword, every video and every highlight', async () => {
        const [dramatic] = await addKeywords('dramatic', 'cute');
        const video = await addVideo('https://youtu.be/one', ['cute', 'dramatic']);
        const highlight = await addHighlight(video.id, ['dramatic']);

        const response = await jsonRequest(`/keywords/${dramatic.id}`, 'PATCH', { name: 'Drama', groups: ['artists'] });

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { id: dramatic.id, name: 'drama', groups: ['artists'] });
        assert.deepEqual(await keywordNames(), ['cute', 'drama']);

        const [savedVideo] = await testDb.select().from(videosTable).where(eq(videosTable.id, video.id));
        assert.deepEqual(savedVideo.keywords, ['cute', 'drama']);
        // A rename is not an edit of the video, so its date stays.
        assert.deepEqual(savedVideo.updatedAt, video.updatedAt);

        const [savedHighlight] = await testDb
            .select()
            .from(videoHighlightsTable)
            .where(eq(videoHighlightsTable.id, highlight.id));
        assert.deepEqual(savedHighlight.keywords, ['drama']);
    });

    it('does not rename a keyword to one that already exists', async () => {
        const [dramatic] = await addKeywords('dramatic', 'sad');
        const video = await addVideo('https://youtu.be/one', ['dramatic']);

        const response = await jsonRequest(`/keywords/${dramatic.id}`, 'PATCH', { name: 'sad', groups: ['artists'] });

        assert.equal(response.status, 409);
        assert.deepEqual(await keywordNames(), ['dramatic', 'sad']);
        const [savedVideo] = await testDb.select().from(videosTable).where(eq(videosTable.id, video.id));
        assert.deepEqual(savedVideo.keywords, ['dramatic']);
    });

    it('answers 404 when renaming an unknown keyword', async () => {
        const response = await jsonRequest('/keywords/99', 'PATCH', { name: 'drama', groups: ['artists'] });

        assert.equal(response.status, 404);
    });

    it('deletes a keyword that nothing uses', async () => {
        const [bickering] = await addKeywords('bickering', 'funny');

        const response = await app.request(`/keywords/${bickering.id}`, { method: 'DELETE' });

        assert.equal(response.status, 204);
        assert.deepEqual(await keywordNames(), ['funny']);
    });

    it('keeps a keyword that a video uses', async () => {
        const [funny] = await addKeywords('funny');
        await addVideo('https://youtu.be/one', ['funny']);

        const response = await app.request(`/keywords/${funny.id}`, { method: 'DELETE' });

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), { error: 'The keyword "funny" is still used and cannot be deleted.' });
        assert.deepEqual(await keywordNames(), ['funny']);
    });

    it('keeps a keyword that only a highlight uses', async () => {
        const [funny] = await addKeywords('funny');
        const video = await addVideo('https://youtu.be/one', []);
        await addHighlight(video.id, ['funny']);

        const response = await app.request(`/keywords/${funny.id}`, { method: 'DELETE' });

        assert.equal(response.status, 409);
        assert.deepEqual(await keywordNames(), ['funny']);
    });

    it('answers 404 when deleting an unknown keyword', async () => {
        await addKeywords('funny');

        for (const id of ['99', 'abc']) {
            const response = await app.request(`/keywords/${id}`, { method: 'DELETE' });
            assert.equal(response.status, 404, id);
        }
        assert.deepEqual(await keywordNames(), ['funny']);
    });
});

describe('ensureKeywords', () => {
    it('fills an empty table with the default keywords and the used ones', async () => {
        await addVideo('https://youtu.be/one', ['bickering']);

        await ensureKeywords();

        assert.deepEqual(await keywordNames(), [...DEFAULT_KEYWORDS, 'bickering'].sort());
    });

    it('only adds used keywords that are missing once the table has keywords', async () => {
        await addKeywords('cute');
        const video = await addVideo('https://youtu.be/one', ['cute']);
        await addHighlight(video.id, ['bickering']);

        await ensureKeywords();

        // The default keyword "funny" does not come back after it was deleted.
        assert.deepEqual(await keywordNames(), ['bickering', 'cute']);
    });
});
