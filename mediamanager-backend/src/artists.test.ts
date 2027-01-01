import assert from 'node:assert/strict';
import { beforeEach, describe, it, type TestContext } from 'node:test';
import { eq } from 'drizzle-orm';
import app from './app.js';
import { db } from './db/index.js';
import {
    albumTracksTable,
    albumsTable,
    artistsTable,
    idolsTable,
    membersTable,
    videoHighlightMembersTable,
    videoHighlightsTable,
    videoMembersTable,
    videosTable,
    youtubeChannelMembersTable,
    youtubeChannelsTable,
} from './db/schema.js';
import { resetTestDatabase, testDb } from './testing/test-database.js';
import { setYouTubeApiKey } from './testing/youtube-api-key.js';

beforeEach(resetTestDatabase);

function jsonRequest(path: string, method: string, body: unknown) {
    return app.request(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
}

async function addArtist(values: Partial<typeof artistsTable.$inferInsert> = {}) {
    const [artist] = await testDb.insert(artistsTable).values({ name: 'tripleS', ...values }).returning();
    return artist;
}

async function addMember(artistId: number, values: Partial<typeof membersTable.$inferInsert> = {}) {
    const [member] = await testDb.insert(membersTable).values({ artistId, name: 'SooMin', ...values }).returning();
    return member;
}

async function addIdol(name = 'Yena') {
    const [idol] = await testDb.insert(idolsTable).values({ name }).returning();
    return idol;
}

async function addChannel(artistId: number, url = 'https://www.youtube.com/@triplescosmos/videos') {
    const [channel] = await testDb
        .insert(youtubeChannelsTable)
        .values({ artistId, name: '@triplescosmos', url })
        .returning();
    return channel;
}

async function findArtist(id: number) {
    const [artist] = await testDb.select().from(artistsTable).where(eq(artistsTable.id, id));
    return artist;
}

async function findMember(id: number) {
    const [member] = await testDb.select().from(membersTable).where(eq(membersTable.id, id));
    return member;
}

async function savedChannels() {
    return testDb.select().from(youtubeChannelsTable);
}

async function savedChannelMembers() {
    return testDb.select().from(youtubeChannelMembersTable);
}

describe('listing artists', () => {
    it('returns artists with their members and channels', async () => {
        const artist = await addArtist({ gender: 'female' });
        await addMember(artist.id, { name: 'SeoYeon' });
        await addChannel(artist.id);

        const response = await app.request('/artists');

        assert.equal(response.status, 200);
        const { artists } = await response.json();
        assert.equal(artists.length, 1);
        assert.equal(artists[0].name, 'tripleS');
        assert.equal(artists[0].gender, 'female');
        assert.deepEqual(artists[0].members.map((member: { name: string }) => member.name), ['SeoYeon']);
        assert.deepEqual(
            artists[0].youtubeChannels.map((channel: { url: string }) => channel.url),
            ['https://www.youtube.com/@triplescosmos/videos'],
        );
    });

    it("shows the official channel's picture, else the music channel's, never another one", async () => {
        const [triples, effie, aespa] = [await addArtist(), await addArtist({ name: 'Effie' }), await addArtist({ name: 'aespa' })];
        await testDb.insert(youtubeChannelsTable).values([
            { artistId: triples.id, name: 'Music', url: 'https://music.youtube.com/@triples', type: 'music', imageFile: 'channels/music.jpg' },
            { artistId: triples.id, name: 'Official', url: 'https://www.youtube.com/@triples/videos', type: 'official', imageFile: 'channels/official.jpg' },
            { artistId: effie.id, name: 'Effie', url: 'https://music.youtube.com/@effi3e', type: 'music', imageFile: 'channels/effie.jpg' },
            { artistId: aespa.id, name: 'Fan', url: 'https://www.youtube.com/@fan/videos', type: 'fan', imageFile: 'channels/fan.jpg' },
            { artistId: aespa.id, name: 'Karina', url: 'https://www.youtube.com/@karina/videos', type: 'member', imageFile: 'channels/karina.jpg' },
        ]);

        const { artists } = await (await app.request('/artists')).json();

        const imageFileOf = (id: number) => artists.find((artist: { id: number }) => artist.id === id).imageFile;
        assert.equal(imageFileOf(triples.id), 'channels/official.jpg');
        assert.equal(imageFileOf(effie.id), 'channels/effie.jpg');
        assert.equal(imageFileOf(aespa.id), null);
    });

    it('counts the watched videos and the listened releases', async () => {
        const triples = await addArtist();
        const aespa = await addArtist({ name: 'aespa' });
        await testDb.insert(videosTable).values([
            { url: 'https://www.youtube.com/watch?v=1', artistId: triples.id, status: 'watched', rating: 9 },
            // Counts without a rating, too.
            { url: 'https://www.youtube.com/watch?v=2', artistId: triples.id, status: 'watched' },
            { url: 'https://www.youtube.com/watch?v=3', artistId: triples.id, status: 'watching' },
            { url: 'https://www.youtube.com/watch?v=4', artistId: triples.id, status: 'archived' },
        ]);
        const album = { artistId: triples.id, artistName: 'tripleS', title: 'Album', type: 'album', releaseYear: 2026 };
        await testDb.insert(albumsTable).values([
            { ...album, youtubeBrowseId: 'MPREb_1', status: 'listened' },
            { ...album, youtubeBrowseId: 'MPREb_2', status: 'listening' },
        ]);

        const { artists } = await (await app.request('/artists')).json();

        assert.deepEqual(
            artists.map((artist: { id: number; videoCount: number; releaseCount: number }) => [artist.id, artist.videoCount, artist.releaseCount]),
            [[aespa.id, 0, 0], [triples.id, 2, 1]],
        );
    });

    it('averages the ratings of the watched videos', async () => {
        const triples = await addArtist();
        const aespa = await addArtist({ name: 'aespa' });
        await testDb.insert(videosTable).values([
            { url: 'https://www.youtube.com/watch?v=1', artistId: triples.id, status: 'watched', rating: 9 },
            { url: 'https://www.youtube.com/watch?v=2', artistId: triples.id, status: 'watched', rating: 6 },
            { url: 'https://www.youtube.com/watch?v=3', artistId: triples.id, status: 'watched', skipped: true },
            // Not in the artist's collection yet, or not theirs.
            { url: 'https://www.youtube.com/watch?v=4', artistId: triples.id, status: 'watching', rating: 1 },
            { url: 'https://www.youtube.com/watch?v=5', artistId: null, status: 'archived', rating: 1 },
        ]);

        const { artists } = await (await app.request('/artists')).json();

        assert.deepEqual(
            artists.map((artist: { id: number; videoRating: number | null; musicRating: number | null }) => [artist.id, artist.videoRating, artist.musicRating]),
            [[aespa.id, null, null], [triples.id, 7.5, null]],
        );
    });

    it('averages the ratings of the listened songs, each counting the same', async () => {
        const artist = await addArtist();
        async function addAlbum(browseId: string, status: string, ratings: Array<number | null>) {
            const [album] = await testDb.insert(albumsTable)
                .values({ artistId: artist.id, artistName: 'tripleS', title: browseId, type: 'album', releaseYear: 2026, youtubeBrowseId: browseId, status })
                .returning();
            await testDb.insert(albumTracksTable).values(ratings.map((rating, index) => (
                { albumId: album.id, position: index + 1, title: `Song ${index + 1}`, videoId: `${browseId}-${index}`, rating }
            )));
        }
        await addAlbum('MPREb_single', 'listened', [10]);
        await addAlbum('MPREb_album', 'listened', [7, 7, null]);
        await addAlbum('MPREb_open', 'listening', [1]);

        const { artists } = await (await app.request('/artists')).json();

        // 24 / 3 songs; the average of the two albums would be 8.5.
        assert.equal(artists[0].musicRating, 8);
        assert.equal(artists[0].videoRating, null);
    });

    it('lists the other artists of a member who is linked to an idol', async () => {
        const idol = await addIdol('Wonyoung');
        const ive = await addArtist({ name: 'IVE' });
        const izone = await addArtist({ name: 'IZ*ONE', status: 'disbanded' });
        const wonyoung = await addMember(ive.id, { name: 'Wonyoung', idolId: idol.id });
        await addMember(izone.id, { name: 'Wonyoung', idolId: idol.id });
        const gaeul = await addMember(ive.id, { name: 'Gaeul' });

        const response = await app.request('/artists');

        const result = await response.json();
        const iveResult = result.artists.find((item: { name: string }) => item.name === 'IVE');
        const findMemberResult = (id: number) => iveResult.members.find((item: { id: number }) => item.id === id);
        assert.deepEqual(findMemberResult(wonyoung.id).otherGroups, [{
            artistId: izone.id,
            artistName: 'IZ*ONE',
            memberName: 'Wonyoung',
            isPast: true,
        }]);
        assert.deepEqual(findMemberResult(gaeul.id).otherGroups, []);
    });

    it('lists the artists that share members, oldest debut first and unknown dates last', async () => {
        const loona = await addArtist({ name: 'LOONA', debutDate: '2018-08-19' });
        const artms = await addArtist({ name: 'ARTMS', debutDate: '2024-05-31' });
        const chuu = await addArtist({ name: 'CHUU' });
        const loossemble = await addArtist({ name: 'Loossemble', debutDate: '2023-09-15' });
        const unrelated = await addArtist({ name: 'aespa', debutDate: '2020-11-17' });
        await addMember(unrelated.id, { name: 'Karina' });
        for (const [name, artist] of [['HeeJin', artms], ['Kim Lip', artms], ['ViVi', loossemble], ['Chuu', chuu]] as const) {
            const idol = await addIdol(name);
            await addMember(loona.id, { name, idolId: idol.id });
            await addMember(artist.id, { name, idolId: idol.id });
        }

        const { artists } = await (await app.request('/artists')).json();

        const relatedOf = (id: number) => artists.find((artist: { id: number }) => artist.id === id).relatedArtists;
        assert.deepEqual(relatedOf(loona.id), [
            { artistId: loossemble.id, sharedMemberNames: ['ViVi'] },
            { artistId: artms.id, sharedMemberNames: ['HeeJin', 'Kim Lip'] },
            { artistId: chuu.id, sharedMemberNames: ['Chuu'] },
        ]);
        assert.deepEqual(relatedOf(artms.id), [{ artistId: loona.id, sharedMemberNames: ['HeeJin', 'Kim Lip'] }]);
        assert.deepEqual(relatedOf(unrelated.id), []);
    });

    it("counts a member's videos, highlights and keywords, and the keywords of the artist's watched videos", async () => {
        const triples = await addArtist();
        const sooMin = await addMember(triples.id);
        const [watched, watching] = await testDb.insert(videosTable).values([
            { url: 'https://www.youtube.com/watch?v=1', artistId: triples.id, status: 'watched', keywords: ['funny'] },
            { url: 'https://www.youtube.com/watch?v=2', artistId: triples.id, status: 'watching', keywords: ['sad'] },
        ]).returning();
        await testDb.insert(videoMembersTable).values([
            { videoId: watched.id, memberId: sooMin.id },
            { videoId: watching.id, memberId: sooMin.id },
        ]);
        const highlight = { videoId: watched.id, description: 'Scene', positionSeconds: 10 };
        const [ownHighlight] = await testDb.insert(videoHighlightsTable).values([
            { ...highlight, keywords: ['funny', 'cute'] },
            { ...highlight, keywords: ['cool'] },
        ]).returning();
        await testDb.insert(videoHighlightMembersTable).values({ highlightId: ownHighlight.id, memberId: sooMin.id });

        const { artists: [artist] } = await (await app.request('/artists')).json();

        assert.deepEqual(artist.keywords, [
            { name: 'cool', videoCount: 1, rating: null },
            { name: 'cute', videoCount: 1, rating: null },
            { name: 'funny', videoCount: 1, rating: null },
        ]);
        const [member] = artist.members;
        assert.equal(member.videoCount, 2);
        assert.equal(member.highlightCount, 1);
        assert.deepEqual(member.keywords, [
            { name: 'cute', videoCount: 1 },
            { name: 'funny', videoCount: 1 },
            { name: 'sad', videoCount: 1 },
        ]);
    });

    it('calls another group past when it disbanded or the idol left it', async () => {
        const idol = await addIdol('HeeJin');
        const artms = await addArtist({ name: 'ARTMS' });
        const loona = await addArtist({ name: 'LOONA' });
        await addMember(artms.id, { name: 'HeeJin', idolId: idol.id });
        await addMember(loona.id, { name: 'HeeJin', idolId: idol.id, status: 'former' });

        const { artists } = await (await app.request('/artists')).json();

        const isPastOf = (id: number) => artists.find((item: { id: number }) => item.id === id).members[0].otherGroups[0].isPast;
        assert.equal(isPastOf(artms.id), true);
        assert.equal(isPastOf(loona.id), false);
    });

    it('estimates the end of the contract', async () => {
        await addArtist({ debutDate: '2015-10-20' });

        const { artists } = await (await app.request('/artists')).json();

        assert.deepEqual(artists[0].contractEnd, { date: '2022-10-20', likelyRenewed: true });
    });
});

describe('adding and editing artists', () => {
    it('creates an artist with a trimmed name and its gender', async () => {
        const response = await jsonRequest('/artists', 'POST', { name: ' tripleS ', gender: 'female' });

        assert.equal(response.status, 201);
        const artist = await response.json();
        const saved = await findArtist(artist.id);
        assert.equal(saved.name, 'tripleS');
        assert.equal(saved.gender, 'female');
    });

    it('rejects a second artist with the same name', async () => {
        await addArtist();

        const response = await jsonRequest('/artists', 'POST', { name: 'tripleS' });

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), { error: 'An artist with this name already exists.' });
        assert.equal((await testDb.select().from(artistsTable)).length, 1);
    });

    it('rejects an unknown artist gender', async () => {
        const response = await jsonRequest('/artists', 'POST', { name: 'tripleS', gender: 'group' });

        assert.equal(response.status, 400);
        assert.deepEqual(await testDb.select().from(artistsTable), []);
    });

    it('saves the type, status and debut date of an artist', async () => {
        const artist = await addArtist({ name: 'QWER' });

        const response = await jsonRequest(`/artists/${artist.id}`, 'PATCH', {
            name: 'QWER',
            type: 'band',
            status: 'disbanded',
            debutDate: '2023-10-18',
        });

        assert.equal(response.status, 200);
        assert.equal((await response.json()).status, 'disbanded');
        const saved = await findArtist(artist.id);
        assert.equal(saved.type, 'band');
        assert.equal(saved.status, 'disbanded');
        assert.equal(saved.debutDate, '2023-10-18');
    });

    it('keeps the debut date when an artist update leaves it out', async () => {
        const artist = await addArtist({ name: 'ARTMS', debutDate: '2024-05-31' });

        const response = await jsonRequest(`/artists/${artist.id}`, 'PATCH', { name: 'ARTMS' });

        assert.equal(response.status, 200);
        assert.equal((await findArtist(artist.id)).debutDate, '2024-05-31');
    });

    it('rejects invalid artist details', async () => {
        const artist = await addArtist({ name: 'IZ*ONE' });

        for (const body of [
            { name: 'IZ*ONE', type: 'orchestra' },
            { name: 'IZ*ONE', status: 'hiatus' },
            { name: 'IZ*ONE', debutDate: '2024-02-30' },
            { name: ' ' },
        ]) {
            const response = await jsonRequest(`/artists/${artist.id}`, 'PATCH', body);
            assert.equal(response.status, 400, JSON.stringify(body));
        }
        const saved = await findArtist(artist.id);
        assert.equal(saved.type, 'group');
        assert.equal(saved.status, 'active');
    });

    it('answers 409 when an artist is renamed to a name that already exists', async () => {
        await addArtist({ name: 'IVE' });
        const artist = await addArtist({ name: 'IZ*ONE' });

        const response = await jsonRequest(`/artists/${artist.id}`, 'PATCH', { name: 'IVE' });

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), { error: 'An artist with this name already exists.' });
        assert.equal((await findArtist(artist.id)).name, 'IZ*ONE');
    });

    it('answers 404 for an unknown artist', async () => {
        const response = await jsonRequest('/artists/99', 'PATCH', { name: 'IVE' });

        assert.equal(response.status, 404);
    });

    it('leaves other database errors to the shared 503 handler', async (t) => {
        const artist = await addArtist();
        t.mock.method(console, 'error', () => {});
        // The only mocks left: PGlite cannot lose its connection, so the outage is simulated.
        t.mock.method(db, 'update', () => {
            throw new Error('Connection terminated unexpectedly');
        });
        t.mock.method(db, 'execute', async () => {
            throw new Error('Connection terminated unexpectedly');
        });

        const response = await jsonRequest(`/artists/${artist.id}`, 'PATCH', { name: 'IVE' });

        assert.equal(response.status, 503);
    });

    // Artists and members are only edited, never deleted: videos, albums, and members depend on them.
    it('does not allow deleting artists or members', async () => {
        const artist = await addArtist();
        const member = await addMember(artist.id);

        assert.equal((await app.request(`/artists/${artist.id}`, { method: 'DELETE' })).status, 404);
        assert.equal((await app.request(`/members/${member.id}`, { method: 'DELETE' })).status, 404);
        assert.ok(await findArtist(artist.id));
        assert.ok(await findMember(member.id));
    });
});

describe('artists saved only for their music', () => {
    it('changes the mark only when it is sent', async () => {
        const artist = await addArtist();

        const marked = await jsonRequest(`/artists/${artist.id}`, 'PATCH', { name: 'tripleS', isMusicOnly: true });
        assert.equal(marked.status, 200);
        assert.equal((await findArtist(artist.id)).isMusicOnly, true);

        await jsonRequest(`/artists/${artist.id}`, 'PATCH', { name: 'tripleS', status: 'disbanded' });
        assert.equal((await findArtist(artist.id)).isMusicOnly, true);
    });

    it('can be marked with members, which stay saved, and another member does not change it', async () => {
        const artist = await addArtist();
        const member = await addMember(artist.id);

        const response = await jsonRequest(`/artists/${artist.id}`, 'PATCH', { name: 'tripleS', isMusicOnly: true });

        assert.equal(response.status, 200);
        assert.ok(await findMember(member.id));

        await jsonRequest(`/artists/${artist.id}/members`, 'POST', { name: 'SooMin', aliases: [] });
        assert.equal((await findArtist(artist.id)).isMusicOnly, true);
    });

    it('becomes a full artist with its first member', async () => {
        const artist = await addArtist({ isMusicOnly: true });
        const other = await addArtist({ name: 'Effie', isMusicOnly: true });

        const response = await jsonRequest(`/artists/${artist.id}/members`, 'POST', { name: 'SooMin', aliases: [] });

        assert.equal(response.status, 201);
        assert.equal((await findArtist(artist.id)).isMusicOnly, false);
        assert.equal((await findArtist(other.id)).isMusicOnly, true);
    });
});

describe('members', () => {
    it('creates a member with a former status and useful aliases only', async () => {
        const artist = await addArtist();

        const response = await jsonRequest(`/artists/${artist.id}/members`, 'POST', {
            name: 'SooMin',
            status: 'former',
            // The name itself and duplicates add nothing to the search.
            aliases: ['Soomin', '수민', '수민', ''],
        });

        assert.equal(response.status, 201);
        const member = await findMember((await response.json()).id);
        assert.equal(member.artistId, artist.id);
        assert.equal(member.status, 'former');
        assert.deepEqual(member.aliases, ['수민']);
    });

    it('answers 404 when the artist of a new member does not exist', async () => {
        const response = await jsonRequest('/artists/99/members', 'POST', { name: 'SooMin', aliases: [] });

        assert.equal(response.status, 404);
        assert.deepEqual(await testDb.select().from(membersTable), []);
    });

    it('answers 409 when the artist already has a member with this name', async () => {
        const artist = await addArtist();
        await addMember(artist.id, { name: 'SooMin' });

        const response = await jsonRequest(`/artists/${artist.id}/members`, 'POST', { name: 'SooMin', aliases: [] });

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), { error: 'This artist already has a member with this name.' });
    });

    it('updates a member through the /members route from openapi.yaml', async () => {
        const artist = await addArtist();
        const member = await addMember(artist.id);

        const response = await jsonRequest(`/members/${member.id}`, 'PATCH', {
            name: 'SooMin',
            status: 'former',
            aliases: ['수민'],
        });

        assert.equal(response.status, 200);
        const saved = await findMember(member.id);
        assert.equal(saved.status, 'former');
        assert.deepEqual(saved.aliases, ['수민']);
    });

    it('no longer serves members below the artists route', async () => {
        const response = await app.request('/artists/members/5', { method: 'PATCH' });

        assert.equal(response.status, 404);
    });

    it('answers 409 when a member is renamed to a name the artist already has', async () => {
        const artist = await addArtist();
        await addMember(artist.id, { name: 'Yena' });
        const member = await addMember(artist.id, { name: 'SooMin' });

        const response = await jsonRequest(`/members/${member.id}`, 'PATCH', { name: 'Yena', aliases: [] });

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), { error: 'This artist already has a member with this name.' });
        assert.equal((await findMember(member.id)).name, 'SooMin');
    });

    it('answers 404 for an unknown member', async () => {
        const response = await jsonRequest('/members/99', 'PATCH', { name: 'Yena', aliases: [] });

        assert.equal(response.status, 404);
    });
});

describe('idols', () => {
    it('creates an idol with a trimmed name', async () => {
        const response = await jsonRequest('/idols', 'POST', { name: '  Yena  ' });

        assert.equal(response.status, 201);
        const idol = await response.json();
        assert.equal(idol.name, 'Yena');
        const [saved] = await testDb.select().from(idolsTable);
        assert.equal(saved.name, 'Yena');
    });

    it('rejects an idol without a name', async () => {
        const response = await jsonRequest('/idols', 'POST', { name: ' ' });

        assert.equal(response.status, 400);
    });

    it('links a member to an idol', async () => {
        const idol = await addIdol();
        const member = await addMember((await addArtist()).id, { name: 'Yena' });

        const response = await jsonRequest(`/members/${member.id}`, 'PATCH', {
            name: 'Yena',
            aliases: [],
            idolId: idol.id,
        });

        assert.equal(response.status, 200);
        assert.equal((await findMember(member.id)).idolId, idol.id);
    });

    it('keeps the idol link when a member update leaves out idolId', async () => {
        const idol = await addIdol();
        const member = await addMember((await addArtist()).id, { name: 'Yena', idolId: idol.id });

        const response = await jsonRequest(`/members/${member.id}`, 'PATCH', { name: 'Yena', aliases: ['예나'] });

        assert.equal(response.status, 200);
        assert.equal((await findMember(member.id)).idolId, idol.id);
    });

    it('removes the idol link with null', async () => {
        const idol = await addIdol();
        const member = await addMember((await addArtist()).id, { name: 'Yena', idolId: idol.id });

        const response = await jsonRequest(`/members/${member.id}`, 'PATCH', { name: 'Yena', aliases: [], idolId: null });

        assert.equal(response.status, 200);
        assert.equal((await findMember(member.id)).idolId, null);
    });

    it('rejects an invalid idolId on a member', async () => {
        const member = await addMember((await addArtist()).id);

        const response = await jsonRequest(`/members/${member.id}`, 'PATCH', { name: 'Yena', aliases: [], idolId: 'abc' });

        assert.equal(response.status, 400);
    });

    it('answers 400 when the idol of a member does not exist', async () => {
        const member = await addMember((await addArtist()).id, { name: 'Yena' });

        const response = await jsonRequest(`/members/${member.id}`, 'PATCH', { name: 'Yena', aliases: [], idolId: 999 });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'Idol not found.' });
        assert.equal((await findMember(member.id)).idolId, null);
    });
});

describe('YouTube channels of an artist', () => {
    it('adds a YouTube channel and normalizes its videos URL', async (t) => {
        // Without a key the name comes from the URL, so no network request is made.
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist();

        const response = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', {
            url: 'https://www.youtube.com/@PandanimRS',
            type: 'official',
        });

        assert.equal(response.status, 201);
        const [channel] = await savedChannels();
        assert.equal(channel.artistId, artist.id);
        assert.equal(channel.name, '@PandanimRS');
        assert.equal(channel.url, 'https://www.youtube.com/@PandanimRS/videos');
    });

    it('retrieves the YouTube channel name when only a URL is provided', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            const endpoint = new URL(String(input));
            assert.equal(endpoint.hostname, 'www.googleapis.com');
            assert.equal(endpoint.searchParams.get('forHandle'), '@triplescosmos');
            return Response.json({ items: [{ snippet: { title: 'tripleS official' } }] });
        });
        const artist = await addArtist();

        const response = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', {
            url: 'https://www.youtube.com/@triplescosmos/videos',
            type: 'official',
        });

        assert.equal(response.status, 201);
        const [channel] = await savedChannels();
        assert.equal(channel.name, 'tripleS official');
        assert.equal(channel.url, 'https://www.youtube.com/@triplescosmos/videos');
    });

    it('adds a YouTube channel using its URL identifier when the Data API fails', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');
        t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 403 }));
        t.mock.method(console, 'error', () => {});
        const artist = await addArtist();

        const response = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', {
            url: 'https://www.youtube.com/@triplescosmos',
            type: 'official',
        });

        assert.equal(response.status, 201);
        const [channel] = await savedChannels();
        assert.equal(channel.name, '@triplescosmos');
    });

    it('uses the URL identifier instead of a provided YouTube channel name', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist({ name: 'Kim Chaeyeon' });

        const response = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', {
            name: '13년 차 신인 김채연 KimChaeYeon',
            url: 'https://www.youtube.com/@13%EB%85%84%EC%B0%A8%EC%8B%A0%EC%9D%B8%EA%B9%80%EC%B1%84%EC%97%B0',
            type: 'official',
        });

        assert.equal(response.status, 201);
        const [channel] = await savedChannels();
        assert.equal(channel.name, '@13년차신인김채연');
        assert.equal(
            channel.url,
            'https://www.youtube.com/@13%EB%85%84%EC%B0%A8%EC%8B%A0%EC%9D%B8%EA%B9%80%EC%B1%84%EC%97%B0/videos',
        );
    });

    it('rejects non-YouTube URLs for artist channels', async () => {
        const artist = await addArtist();

        const response = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', {
            name: 'External',
            url: 'https://example.com/@channel',
        });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'Please provide a valid YouTube channel URL and type.' });
        assert.deepEqual(await savedChannels(), []);
    });

    it('stores a music channel as a YouTube Music link, whichever site the link is from', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist({ name: 'Effie' });

        const musicLink = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', {
            url: 'https://music.youtube.com/@effi3e',
            type: 'music',
        });
        const youTubeLink = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', {
            url: 'https://www.youtube.com/channel/UCmhXJji60im7kNUKVaKwlDA/videos',
            type: 'music',
        });

        assert.equal(musicLink.status, 201);
        assert.equal(youTubeLink.status, 201);
        const channels = await savedChannels();
        assert.deepEqual(channels.map((channel) => channel.url).sort(), [
            'https://music.youtube.com/@effi3e',
            'https://music.youtube.com/channel/UCmhXJji60im7kNUKVaKwlDA',
        ]);
    });

    it('rejects links that do not fit the type of the channel', async () => {
        const artist = await addArtist();

        for (const input of [
            // Only YouTube has these old links.
            { url: 'https://www.youtube.com/user/triples', type: 'music' },
            { url: 'https://music.youtube.com/playlist?list=OLAK5uy_example', type: 'music' },
            { url: 'https://music.youtube.com/@effi3e', type: 'official' },
        ]) {
            const response = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', input);
            assert.equal(response.status, 400, JSON.stringify(input));
        }
        assert.deepEqual(await savedChannels(), []);
    });

    it('leaves out the "- Topic" YouTube adds to the name of a music channel', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');
        t.mock.method(globalThis, 'fetch', async () => Response.json({ items: [{ snippet: { title: 'Effie - Topic' } }] }));
        const artist = await addArtist({ name: 'Effie' });

        const response = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', {
            url: 'https://music.youtube.com/channel/UCmhXJji60im7kNUKVaKwlDA',
            type: 'music',
        });

        assert.equal(response.status, 201);
        assert.equal((await savedChannels())[0].name, 'Effie');
    });

    it('stores the type of a channel and rejects unknown types', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist();

        const fanChannel = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', {
            url: 'https://www.youtube.com/@MangoNimYT',
            type: 'fan',
        });
        const withoutType = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', {
            url: 'https://www.youtube.com/@triplescosmos',
        });
        const unknownType = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', {
            url: 'https://www.youtube.com/@triplescosmos',
            type: 'label',
        });

        assert.equal(fanChannel.status, 201);
        assert.equal(withoutType.status, 400);
        assert.equal(unknownType.status, 400);
        const channels = await savedChannels();
        assert.deepEqual(channels.map((channel) => channel.type), ['fan']);
    });

    it('answers 404 when the artist does not exist', async (t) => {
        setYouTubeApiKey(t, undefined);

        const response = await jsonRequest('/artists/99/youtube-channels', 'POST', {
            url: 'https://www.youtube.com/@triplescosmos',
            type: 'official',
        });

        assert.equal(response.status, 404);
        assert.deepEqual(await savedChannels(), []);
    });

    it('answers 409 when a YouTube channel is added twice', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist();
        const saved = await addChannel(artist.id, 'https://www.youtube.com/@triplescosmos/videos');
        // A duplicate is found before YouTube is asked.
        const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('YouTube must not be asked for a duplicate.');
        });

        // Another spelling of the same channel URL.
        const response = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', {
            url: 'youtube.com/@triplescosmos/',
            type: 'official',
        });

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), {
            error: 'This YouTube channel has already been added to this artist.',
            channelId: saved.id,
        });
        assert.equal((await savedChannels()).length, 1);
        assert.equal(fetchMock.mock.callCount(), 0);
    });

    it('changes the URL, name and type of a channel', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist();
        const channel = await addChannel(artist.id);

        const response = await jsonRequest(`/artists/youtube-channels/${channel.id}`, 'PATCH', {
            url: 'https://www.youtube.com/@triplesofficial',
            type: 'member',
        });

        assert.equal(response.status, 200);
        const [saved] = await savedChannels();
        assert.equal(saved.url, 'https://www.youtube.com/@triplesofficial/videos');
        assert.equal(saved.name, '@triplesofficial');
        assert.equal(saved.type, 'member');
    });

    it('links a new member channel to the members who run it', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist();
        const soomin = await addMember(artist.id, { name: 'SooMin' });
        const kaede = await addMember(artist.id, { name: 'Kaede' });

        const response = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', {
            url: 'https://www.youtube.com/@naseojiyu',
            type: 'member',
            // Sent twice, saved once.
            memberIds: [kaede.id, soomin.id, kaede.id],
        });

        assert.equal(response.status, 201);
        assert.deepEqual((await response.json()).memberIds, [soomin.id, kaede.id]);
        const { artists } = await (await app.request('/artists')).json();
        assert.deepEqual(artists[0].youtubeChannels[0].memberIds, [soomin.id, kaede.id]);
    });

    it('replaces the members of a channel, and keeps them when none are sent', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist();
        const soomin = await addMember(artist.id, { name: 'SooMin' });
        const kaede = await addMember(artist.id, { name: 'Kaede' });
        const channel = await addChannel(artist.id);
        await testDb.insert(youtubeChannelMembersTable).values({ channelId: channel.id, memberId: soomin.id });
        const input = { url: channel.url, type: 'member' };

        const replaced = await jsonRequest(`/artists/youtube-channels/${channel.id}`, 'PATCH', { ...input, memberIds: [kaede.id] });
        const kept = await jsonRequest(`/artists/youtube-channels/${channel.id}`, 'PATCH', input);

        assert.deepEqual((await replaced.json()).memberIds, [kaede.id]);
        assert.deepEqual((await kept.json()).memberIds, [kaede.id]);
        assert.deepEqual(await savedChannelMembers(), [{ channelId: channel.id, memberId: kaede.id }]);
    });

    it('removes the members when the channel is no longer a member channel', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist();
        const member = await addMember(artist.id);
        const channel = await addChannel(artist.id);
        await testDb.insert(youtubeChannelMembersTable).values({ channelId: channel.id, memberId: member.id });

        const response = await jsonRequest(`/artists/youtube-channels/${channel.id}`, 'PATCH', { url: channel.url, type: 'fan' });

        assert.equal(response.status, 200);
        assert.deepEqual((await response.json()).memberIds, []);
        assert.deepEqual(await savedChannelMembers(), []);
    });

    it('rejects members of another artist and members of an official channel', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist();
        const member = await addMember(artist.id);
        const otherArtist = await addArtist({ name: 'IVE' });
        const otherMember = await addMember(otherArtist.id, { name: 'Rei' });
        const channel = await addChannel(artist.id);

        const added = await jsonRequest(`/artists/${artist.id}/youtube-channels`, 'POST', {
            url: 'https://www.youtube.com/@naseojiyu',
            type: 'member',
            memberIds: [member.id, otherMember.id],
        });
        const changed = await jsonRequest(`/artists/youtube-channels/${channel.id}`, 'PATCH', {
            url: channel.url,
            type: 'official',
            memberIds: [member.id],
        });

        assert.equal(added.status, 400);
        assert.deepEqual(await added.json(), { error: 'Channel members must belong to the artist of the channel.' });
        assert.equal(changed.status, 400);
        assert.deepEqual(await changed.json(), { error: 'Only a channel of type "member" can have members.' });
        assert.equal((await savedChannels()).length, 1);
        assert.deepEqual(await savedChannelMembers(), []);
    });

    it('answers 409 when a channel is changed to one the artist already has', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist();
        const other = await addChannel(artist.id, 'https://www.youtube.com/@triplescosmos/videos');
        const channel = await addChannel(artist.id, 'https://www.youtube.com/@triplesofficial/videos');

        const response = await jsonRequest(`/artists/youtube-channels/${channel.id}`, 'PATCH', {
            url: 'https://www.youtube.com/@triplescosmos',
            type: 'official',
        });

        assert.equal(response.status, 409);
        assert.equal((await response.json()).channelId, other.id);
        const [saved] = await testDb.select().from(youtubeChannelsTable).where(eq(youtubeChannelsTable.id, channel.id));
        assert.equal(saved.url, 'https://www.youtube.com/@triplesofficial/videos');
    });

    it('answers 404 when changing an unknown channel', async (t) => {
        setYouTubeApiKey(t, undefined);

        const response = await jsonRequest('/artists/youtube-channels/99', 'PATCH', {
            url: 'https://www.youtube.com/@triplescosmos',
            type: 'official',
        });

        assert.equal(response.status, 404);
    });

    it('deletes a YouTube channel, also one that is linked to members', async () => {
        const artist = await addArtist();
        const channel = await addChannel(artist.id);
        const member = await addMember(artist.id);
        await testDb.insert(youtubeChannelMembersTable).values({ channelId: channel.id, memberId: member.id });

        const response = await app.request(`/artists/youtube-channels/${channel.id}`, { method: 'DELETE' });

        assert.equal(response.status, 204);
        assert.deepEqual(await savedChannels(), []);
    });

    it('answers 404 when deleting an unknown channel', async () => {
        const response = await app.request('/artists/youtube-channels/99', { method: 'DELETE' });

        assert.equal(response.status, 404);
    });
});
