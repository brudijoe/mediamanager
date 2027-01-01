import { addMinutes } from 'date-fns';
import { Hono } from 'hono';
import { z } from 'zod';
import { and, asc, count, eq, gt, inArray, isNotNull, isNull, lte, notInArray, or } from 'drizzle-orm';
import { db } from './db/index.js';
import {
    artistsTable,
    entertainmentChannelsTable,
    videoGroupsTable,
    videoMembersTable,
    videosTable,
    membersTable,
    videoHighlightMembersTable,
    videoHighlightsTable,
    videoRewatchesTable,
    youtubeChannelsTable,
} from './db/schema.js';
import { isSeen, lastWatchedAt } from './lib/seen-videos.js';
import {
    getYouTubeThumbnailUrl,
    getYouTubeTimestampSeconds,
    getYouTubeVideoId,
} from './lib/youtube.js';
import { fetchYouTubeDataApiVideoInfo } from './lib/youtube-data-api.js';
import { fetchYouTubeVideoInfo } from './lib/youtube-video-info.js';
import { hasEnglishSubtitlesInTitle, needsSubtitles } from './lib/title-subtitles.js';
import { MAX_URL_LENGTH, databaseId, dateOnly, idParams, jsonBody, positionSeconds } from './lib/validation.js';
import { MAX_KEYWORD_LENGTH } from './lib/keywords.js';
import { findMissingKeywords } from './keywords.js';
import { youtubeRateLimit } from './lib/rate-limit.js';
import { REFRESH_COOLDOWN_MINUTES, cooldownResponse, refreshRemainingMsUntil } from './lib/refresh-cooldown.js';
import { suggestRelatedVideoIds } from './lib/related-suggestions.js';
import { removeImage, storeImage } from './lib/images.js';

const app = new Hono();

const MAX_HIGHLIGHTS_PER_VIDEO = 100;

function unknownKeywordsError(names: string[]) {
    return { error: `Unknown keywords: ${names.join(', ')}.` };
}

function addThumbnail<T extends {
    url: string;
    title: string | null;
    refreshAvailableAt?: Date | null;
    subtitleNotifiedAt?: Date | null;
}>(video: T) {
    const { refreshAvailableAt, subtitleNotifiedAt: _subtitleNotifiedAt, ...videoData } = video;
    return {
        ...videoData,
        thumbnailUrl: getYouTubeThumbnailUrl(video.url),
        refreshRemainingMs: refreshRemainingMsUntil(refreshAvailableAt),
        subtitlesNeeded: needsSubtitles(video.title),
    };
}

type VideoMetadata = {
    title: string | null;
    channelName: string | null;
    channelId: string | null;
    publishedAt: string | null;
    durationSeconds: number | null;
    englishSubtitles: boolean | null;
    subtitleCheckedAt: Date | null;
    subtitleCheckFailed: boolean;
};

// Far above real use, but they keep one request from sending thousands of
// ids or keywords to the database.
export const MAX_MEMBERS_PER_ITEM = 50;
export const MAX_KEYWORDS_PER_ITEM = 50;

// Keywords are checked against the keywords table in the handlers; here only the shape.
const keywordList = z.array(z.string().max(MAX_KEYWORD_LENGTH)).max(MAX_KEYWORDS_PER_ITEM);
const memberIdList = z.array(databaseId).max(MAX_MEMBERS_PER_ITEM);

const newVideoSchema = z.object({
    url: z.string().trim().max(MAX_URL_LENGTH).refine((url) => getYouTubeVideoId(url) !== null),
    // Without it the link decides: one with a position is being watched already.
    status: z.enum(['to-watch', 'watching']).optional(),
});

const videoDetailsSchema = z.object({
    // Blank counts as "no description", so the app falls back to the YouTube title.
    description: z.string().max(5000).nullable()
        .transform((description) => description?.trim() || null),
    publishedAt: dateOnly.nullable(),
    rating: z.int().min(1).max(10).nullable(),
    skipped: z.boolean(),
    status: z.enum(['to-watch', 'watching', 'watched', 'archived']),
    artistId: databaseId.nullable(),
    isCollaboration: z.boolean(),
    memberIds: memberIdList,
    keywords: keywordList,
    // Optional: only the resume dialog sends a new watch position.
    positionSeconds: positionSeconds.nullable().optional(),
// A skipped video has no rating, like a skipped song.
}).refine((details) => !(details.skipped && details.rating !== null));

const rewatchSchema = z.object({
    // Null for now; a time brings back a rewatch that was deleted by mistake (ADR 0039).
    watchedAt: z.iso.datetime().nullable(),
});

// Far above real use, like the other limits.
const MAX_RELATED_VIDEOS = 100;

const relatedVideosSchema = z.object({
    videoIds: z.array(databaseId).max(MAX_RELATED_VIDEOS),
});

const highlightSchema = z.object({
    // Blank counts as "no description", so the app falls back to members and keywords.
    description: z.string().max(5000).nullable()
        .transform((description) => description?.trim() || null),
    positionSeconds,
    endSeconds: positionSeconds.nullable(),
    rating: z.int().min(1).max(10).nullable(),
    memberIds: memberIdList,
    keywords: keywordList,
}).refine(
    (highlight) => highlight.endSeconds === null || highlight.endSeconds > highlight.positionSeconds,
    { message: 'The end must be after the start.', path: ['endSeconds'] },
);

// A frame from the extension as base64, about 33,000 characters (ADR 0027). The limit
// leaves room for busy frames and stays below the route's body limit in app.ts.
export const MAX_HIGHLIGHT_IMAGE_LENGTH = 500_000;

const highlightImageSchema = z.object({
    image: z.string().min(1).max(MAX_HIGHLIGHT_IMAGE_LENGTH).regex(/^[A-Za-z0-9+/]+={0,2}$/),
});

async function fetchVideoMetadata(
    url: string,
    previous?: Partial<VideoMetadata>,
): Promise<VideoMetadata> {
    const [youtubeApiInfo, youtubeScrapedInfo] = await Promise.all([
        fetchYouTubeDataApiVideoInfo(url).catch((error) => {
            console.error('Could not fetch video metadata through YouTube Data API:', error);
            return null;
        }),
        fetchYouTubeVideoInfo(url).catch((error) => {
            console.error('Could not fetch video and subtitle metadata from YouTube:', error);
            return null;
        }),
    ]);

    if (!youtubeApiInfo && !youtubeScrapedInfo && !previous) {
        throw new Error('Video metadata is unavailable from YouTube.');
    }

    let subtitles = {
        englishSubtitles: youtubeScrapedInfo?.englishSubtitles ?? previous?.englishSubtitles ?? null,
        subtitleCheckedAt: youtubeScrapedInfo ? new Date() : previous?.subtitleCheckedAt ?? null,
        subtitleCheckFailed: !youtubeScrapedInfo,
    };

    const title = youtubeApiInfo?.title
        ?? youtubeScrapedInfo?.title
        ?? previous?.title
        ?? null;

    // A title like "[ENG SUB]" already tells us the answer, even when the
    // caption check on the watch page fails.
    if (hasEnglishSubtitlesInTitle(title)) {
        subtitles = {
            englishSubtitles: true,
            subtitleCheckedAt: new Date(),
            subtitleCheckFailed: false,
        };
    }

    return {
        title,
        channelName: youtubeApiInfo?.channelName
            ?? youtubeScrapedInfo?.channelName
            ?? previous?.channelName
            ?? null,
        channelId: youtubeApiInfo?.channelId
            ?? youtubeScrapedInfo?.channelId
            ?? previous?.channelId
            ?? null,
        publishedAt: youtubeApiInfo?.publishedAt
            ?? youtubeScrapedInfo?.publishedAt
            ?? previous?.publishedAt
            ?? null,
        durationSeconds: youtubeApiInfo?.durationSeconds
            ?? youtubeScrapedInfo?.durationSeconds
            ?? previous?.durationSeconds
            ?? null,
        ...subtitles,
    };
}

type VideoRow = typeof videosTable.$inferSelect;
type ArtistChannel = Pick<typeof youtubeChannelsTable.$inferSelect, 'id' | 'artistId' | 'type' | 'youtubeChannelId'>;

/** The saved channels that uploaded the video: several when more than one artist has it, or one has it for YouTube Music, too. */
function findUploaders(video: Pick<VideoRow, 'channelId'>, channels: ArtistChannel[]): ArtistChannel[] {
    return channels.filter((channel) => channel.youtubeChannelId !== null && channel.youtubeChannelId === video.channelId);
}

// Whose video it is (ADR 0056): the artist saved with it. An open video often has none yet, then everyone whose
// saved channel uploaded it.
function findVideoArtists(
    video: Pick<VideoRow, 'artistId' | 'channelId'>,
    channels: ArtistChannel[],
    artists: Array<typeof artistsTable.$inferSelect>,
): Array<{ id: number; name: string }> {
    let artistIds = findUploaders(video, channels).map((channel) => channel.artistId);
    if (video.artistId !== null) {
        artistIds = [video.artistId];
    }
    return artists
        .filter((artist) => artistIds.includes(artist.id))
        .map(({ id, name }) => ({ id, name }));
}

// The saved channel that uploaded the video (ADR 0046). Several artists can share one: then only the
// video's own artist decides, and without one it stays open instead of guessing.
function findArtistChannelId(video: Pick<VideoRow, 'artistId' | 'channelId'>, channels: ArtistChannel[]): number | null {
    const uploaders = findUploaders(video, channels);
    let candidates = uploaders.filter((channel) => channel.artistId === video.artistId);
    if (candidates.length === 0) {
        candidates = uploaders;
    }
    if (new Set(candidates.map((channel) => channel.artistId)).size !== 1) {
        return null;
    }
    // The same channel can be saved for YouTube Music, too; the video belongs to the one on YouTube.
    const channel = candidates.find((item) => item.type !== 'music') ?? candidates[0];
    return channel.id;
}

/** A member of a video or highlight, as the API returns it. */
function toVideoMember(member: typeof membersTable.$inferSelect, artists: Array<typeof artistsTable.$inferSelect>) {
    return {
        id: member.id,
        name: member.name,
        status: member.status,
        aliases: member.aliases,
        artistName: artists.find((artist) => artist.id === member.artistId)?.name ?? null,
    };
}

/** Adds artist, members, highlights and the thumbnail to saved videos, as the API returns them. */
async function toVideoDtos(videos: VideoRow[]) {
    const [artists, members, videoMembers, highlights, highlightMembers, entertainmentChannels, rewatches, artistChannels, groupedVideos] = await Promise.all([
        db.select().from(artistsTable),
        db.select().from(membersTable),
        db.select().from(videoMembersTable),
        db.select().from(videoHighlightsTable),
        db.select().from(videoHighlightMembersTable),
        db.select().from(entertainmentChannelsTable),
        db.select().from(videoRewatchesTable).orderBy(asc(videoRewatchesTable.watchedAt), asc(videoRewatchesTable.id)),
        db.select().from(youtubeChannelsTable).orderBy(asc(youtubeChannelsTable.id)),
        // Not from `videos`: that can be a single one, without the others of its group.
        db.select({ id: videosTable.id, groupId: videosTable.groupId })
            .from(videosTable)
            .where(isNotNull(videosTable.groupId))
            .orderBy(asc(videosTable.publishedAt), asc(videosTable.id)),
    ]);
    const artistsById = new Map(artists.map((artist) => [artist.id, artist]));
    const membersById = new Map(members.map((member) => [member.id, member]));

    return videos.map(({ groupId, ...video }) => {
        const artist = video.artistId ? artistsById.get(video.artistId) : undefined;
        const entertainmentChannel = entertainmentChannels.find((channel) => channel.youtubeChannelId === video.channelId);
        const linkedMembers = videoMembers
            .filter((videoMember) => videoMember.videoId === video.id)
            .map((videoMember) => membersById.get(videoMember.memberId))
            .filter((member) => member !== undefined)
            .map((member) => toVideoMember(member, artists));
        const videoHighlights = highlights
            .filter((highlight) => highlight.videoId === video.id)
            .map((highlight) => ({
                ...highlight,
                members: highlightMembers
                    .filter((highlightMember) => highlightMember.highlightId === highlight.id)
                    .map((highlightMember) => membersById.get(highlightMember.memberId))
                    .filter((member) => member !== undefined)
                    .map((member) => toVideoMember(member, artists)),
            }));
        const videoRewatches = rewatches.filter((rewatch) => rewatch.videoId === video.id);
        return addThumbnail({
            ...video,
            isSeen: isSeen(video.status),
            lastWatchedAt: lastWatchedAt(video, videoRewatches),
            positionSeconds: video.positionSeconds ?? getYouTubeTimestampSeconds(video.url),
            durationSeconds: video.durationSeconds ?? null,
            artistName: artist?.name ?? null,
            artists: findVideoArtists(video, artistChannels, artists),
            artistChannelId: findArtistChannelId(video, artistChannels),
            entertainmentChannelId: entertainmentChannel?.id ?? null,
            members: linkedMembers,
            highlights: videoHighlights,
            groupVideoIds: groupedVideos
                .filter((other) => other.groupId === groupId)
                .map((other) => other.id),
            rewatches: videoRewatches.map((rewatch) => ({ id: rewatch.id, watchedAt: rewatch.watchedAt })),
        });
    });
}

// Return all videos saved in PostgreSQL.
app.get('/', async (context) => {
    const videos = await db.select().from(videosTable).orderBy(asc(videosTable.id));
    return context.json({ videos: await toVideoDtos(videos) });
});

// The YouTube id is not stored on its own, and saved links come in several forms
// (watch?v=, youtu.be/, with a time), so the links are compared by their id.
async function findVideoByYouTubeId(youtubeId: string) {
    const videos = await db.select().from(videosTable).orderBy(asc(videosTable.id));
    return videos.find((savedVideo) => getYouTubeVideoId(savedVideo.url) === youtubeId);
}

// The id of the saved video lets the app offer "Go to video" instead of a dead end.
function alreadyAddedError(videoId: number) {
    return { error: 'This video has already been added.', videoId };
}

// Find a saved video by its YouTube id, e.g. for the browser extension on a watch page.
app.get('/youtube/:youtubeId', async (context) => {
    const video = await findVideoByYouTubeId(context.req.param('youtubeId'));
    if (!video) return context.json({ error: 'Video not found.' }, 404);

    const [videoDto] = await toVideoDtos([video]);
    return context.json(videoDto);
});

// Add a YouTube video URL to PostgreSQL.
app.post('/', youtubeRateLimit, jsonBody(newVideoSchema, 'Please provide a valid YouTube video URL.'), async (context) => {
    const { url, status } = context.req.valid('json');

    // Before asking YouTube: a duplicate needs no metadata.
    const existingVideo = await findVideoByYouTubeId(getYouTubeVideoId(url)!);
    if (existingVideo) {
        return context.json(alreadyAddedError(existingVideo.id), 409);
    }

    const positionSeconds = getYouTubeTimestampSeconds(url);
    let metadata: VideoMetadata = {
        title: null,
        channelName: null,
        channelId: null,
        publishedAt: null,
        durationSeconds: null,
        englishSubtitles: null,
        subtitleCheckedAt: null,
        subtitleCheckFailed: true,
    };
    try {
        metadata = await fetchVideoMetadata(url);
    } catch {
        // Save the video even when both metadata sources are unavailable.
    }

    const values = {
        url,
        refreshAvailableAt: addMinutes(new Date(), REFRESH_COOLDOWN_MINUTES),
        positionSeconds,
        artistId: null,
        description: null,
        rating: null,
        skipped: false,
        status: status ?? (positionSeconds === null ? 'to-watch' : 'watching'),
        isCollaboration: false,
        ...metadata,
        // The user sees the subtitle status right after adding, so ntfy is
        // only for subtitles that show up later. Marking the video as
        // notified keeps the scheduled check from announcing them.
        subtitleNotifiedAt: metadata.englishSubtitles === true ? new Date() : null,
    };
    const video = (await db
        .insert(videosTable)
        .values(values)
        .onConflictDoNothing({ target: videosTable.url })
        .returning())[0] ?? null;

    // Someone saved the same link in the meantime.
    if (!video) {
        const [sameUrl] = await db.select({ id: videosTable.id }).from(videosTable).where(eq(videosTable.url, url)).limit(1);
        return context.json(alreadyAddedError(sameUrl.id), 409);
    }

    const [videoDto] = await toVideoDtos([video]);
    return context.json(videoDto, 201);
});

/** Whether the video was uploaded by a channel of Entertainment, which then says where it belongs. */
async function isEntertainmentVideo(videoId: number): Promise<boolean> {
    const channels = await db
        .select({ id: entertainmentChannelsTable.id })
        .from(videosTable)
        .innerJoin(entertainmentChannelsTable, eq(entertainmentChannelsTable.youtubeChannelId, videosTable.channelId))
        .where(eq(videosTable.id, videoId));
    return channels.length > 0;
}

// Update user-managed video details.
app.patch('/:id', idParams(['id'], 'Video not found.'), jsonBody(videoDetailsSchema, 'Please provide valid video details.'), async (context) => {
    const { id } = context.req.valid('param');

    const body = context.req.valid('json');
    const { rating, skipped, status, artistId, memberIds, isCollaboration, keywords } = body;
    if (status === 'watched' && artistId === null && !await isEntertainmentVideo(id)) {
        return context.json({ error: 'An artist is required when a video is marked as watched.' }, 400);
    }
    if (artistId === null && memberIds.length > 0) {
        return context.json({ error: 'Select an artist before assigning members.' }, 400);
    }

    const [artist] = artistId === null
        ? [null]
        : await db
            .select()
            .from(artistsTable)
            .where(eq(artistsTable.id, artistId))
            .limit(1);
    if (artistId !== null && !artist) {
        return context.json({ error: 'The selected artist does not exist.' }, 404);
    }

    const uniqueMemberIds = [...new Set(memberIds)];
    const uniqueKeywords = [...new Set(keywords)];
    const unknownKeywords = await findMissingKeywords(uniqueKeywords);
    if (unknownKeywords.length > 0) {
        return context.json(unknownKeywordsError(unknownKeywords), 400);
    }
    const selectedMembers = uniqueMemberIds.length > 0
        ? await db.select().from(membersTable).where(inArray(membersTable.id, uniqueMemberIds))
        : [];
    if (selectedMembers.length !== uniqueMemberIds.length) {
        return context.json({ error: 'One or more selected members do not exist.' }, 404);
    }
    if (!isCollaboration && selectedMembers.some((member) => member.artistId !== artistId)) {
        return context.json({ error: 'Selected members must belong to the chosen artist unless this is a collaboration.' }, 400);
    }

    const updatedVideo = await db.transaction(async (transaction) => {
        const [previousVideo] = await transaction
            .select({ status: videosTable.status, watchedAt: videosTable.watchedAt })
            .from(videosTable)
            .where(eq(videosTable.id, id))
            .for('update');
        if (!previousVideo) {
            return null;
        }

        // Only the first time counts, so watching it again does not move it to another year.
        // Editing or archiving a video that is already watched says nothing about when it was watched.
        let watchedAt = previousVideo.watchedAt;
        if (isSeen(status) && !isSeen(previousVideo.status) && watchedAt === null) {
            watchedAt = new Date();
        }

        const [savedVideo] = await transaction
            .update(videosTable)
            .set({
                description: body.description,
                publishedAt: body.publishedAt,
                rating,
                skipped,
                status,
                watchedAt,
                artistId,
                isCollaboration,
                keywords: uniqueKeywords,
                ...(body.positionSeconds === undefined ? {} : { positionSeconds: body.positionSeconds }),
            })
            .where(eq(videosTable.id, id))
            .returning();

        await transaction.delete(videoMembersTable).where(eq(videoMembersTable.videoId, id));
        if (uniqueMemberIds.length > 0) {
            await transaction.insert(videoMembersTable).values(
                uniqueMemberIds.map((memberId) => ({ videoId: id, memberId })),
            );
        }
        // Who is no longer in the video cannot be in its highlights either. Such a highlight could
        // not be saved again, because its members must be assigned to the video.
        const highlightsOfVideo = transaction
            .select({ id: videoHighlightsTable.id })
            .from(videoHighlightsTable)
            .where(eq(videoHighlightsTable.videoId, id));
        await transaction.delete(videoHighlightMembersTable).where(and(
            inArray(videoHighlightMembersTable.highlightId, highlightsOfVideo),
            notInArray(videoHighlightMembersTable.memberId, uniqueMemberIds),
        ));
        return savedVideo;
    });
    if (!updatedVideo) return context.json({ error: 'Video not found.' }, 404);

    return context.json({
        description: updatedVideo.description,
        publishedAt: updatedVideo.publishedAt,
        rating: updatedVideo.rating,
        skipped: updatedVideo.skipped,
        status: updatedVideo.status,
        artistId: updatedVideo.artistId,
        isCollaboration: updatedVideo.isCollaboration,
        memberIds: uniqueMemberIds,
        keywords: uniqueKeywords,
        ...(body.positionSeconds === undefined ? {} : { positionSeconds: updatedVideo.positionSeconds }),
    });
});

// Saves that a seen video was watched once more, now or at the given time (ADR 0039). The video itself stays
// unchanged, so its first date and `updatedAt` do, too.
app.post('/:id/rewatches', idParams(['id'], 'Video not found.'), jsonBody(rewatchSchema, 'Please provide a valid time.'), async (context) => {
    const { id: videoId } = context.req.valid('param');
    const { watchedAt } = context.req.valid('json');

    const [video] = await db.select({ status: videosTable.status }).from(videosTable).where(eq(videosTable.id, videoId)).limit(1);
    if (!video) return context.json({ error: 'Video not found.' }, 404);
    // Otherwise the first time would be counted as a repeat.
    if (!isSeen(video.status)) {
        return context.json({ error: 'Only a watched or archived video can be watched again.' }, 400);
    }

    const [rewatch] = await db
        .insert(videoRewatchesTable)
        .values({ videoId, watchedAt: watchedAt === null ? new Date() : new Date(watchedAt) })
        .returning({ id: videoRewatchesTable.id, watchedAt: videoRewatchesTable.watchedAt });
    return context.json(rewatch, 201);
});

// Takes back a time that was saved by mistake.
app.delete('/:id/rewatches/:rewatchId', idParams(['id', 'rewatchId'], 'Rewatch not found.'), async (context) => {
    const { id: videoId, rewatchId } = context.req.valid('param');

    const deleted = await db.delete(videoRewatchesTable).where(and(
        eq(videoRewatchesTable.id, rewatchId),
        eq(videoRewatchesTable.videoId, videoId),
    )).returning({ id: videoRewatchesTable.id });
    if (deleted.length === 0) return context.json({ error: 'Rewatch not found.' }, 404);
    return context.body(null, 204);
});

/** A group that is down to one video links nothing. Its last video is released by the foreign key. */
async function deleteGroupsOfOne(transaction: Pick<typeof db, 'select' | 'delete'>) {
    const groupsWithSeveralVideos = transaction
        .select({ groupId: videosTable.groupId })
        .from(videosTable)
        .where(isNotNull(videosTable.groupId))
        .groupBy(videosTable.groupId)
        .having(gt(count(), 1));
    await transaction.delete(videoGroupsTable).where(notInArray(videoGroupsTable.id, groupsWithSeveralVideos));
}

// Saved videos that could belong together with this one, the best match first.
app.get('/:id/related/suggestions', idParams(['id'], 'Video not found.'), async (context) => {
    const { id } = context.req.valid('param');
    const videos = await db
        .select({
            id: videosTable.id,
            title: videosTable.title,
            channelId: videosTable.channelId,
            publishedAt: videosTable.publishedAt,
            groupId: videosTable.groupId,
        })
        .from(videosTable)
        .orderBy(asc(videosTable.id));
    const video = videos.find((savedVideo) => savedVideo.id === id);
    if (!video) return context.json({ error: 'Video not found.' }, 404);
    return context.json({ videoIds: suggestRelatedVideoIds(video, videos) });
});

// Sets which videos belong together with this one (ADR 0051): afterwards they and this video are one
// group. Who is not in the list leaves it. Who was in another group brings that whole group along.
app.put('/:id/related', idParams(['id'], 'Video not found.'), jsonBody(relatedVideosSchema, 'Please provide valid videos.'), async (context) => {
    const { id: videoId } = context.req.valid('param');
    const videoIds = [...new Set([videoId, ...context.req.valid('json').videoIds])];

    const error = await db.transaction(async (transaction) => {
        const savedVideos = await transaction
            .select({ id: videosTable.id, groupId: videosTable.groupId })
            .from(videosTable)
            .where(inArray(videosTable.id, videoIds))
            .for('update');
        const video = savedVideos.find((savedVideo) => savedVideo.id === videoId);
        if (!video) {
            return 'Video not found.';
        }
        if (savedVideos.length !== videoIds.length) {
            return 'One or more selected videos do not exist.';
        }

        const oldGroupIds = savedVideos.map((savedVideo) => savedVideo.groupId).filter((groupId) => groupId !== null);
        const otherGroupIds = oldGroupIds.filter((groupId) => groupId !== video.groupId);
        const broughtAlong = await transaction
            .select({ id: videosTable.id })
            .from(videosTable)
            .where(inArray(videosTable.groupId, otherGroupIds));

        // The old groups go, which releases all their videos, also those that leave.
        await transaction.delete(videoGroupsTable).where(inArray(videoGroupsTable.id, oldGroupIds));
        if (videoIds.length > 1) {
            const [group] = await transaction.insert(videoGroupsTable).values({}).returning({ id: videoGroupsTable.id });
            const groupedIds = [...videoIds, ...broughtAlong.map((other) => other.id)];
            await transaction.update(videosTable).set({ groupId: group.id }).where(inArray(videosTable.id, groupedIds));
        }
        return null;
    });
    if (error) return context.json({ error }, 404);
    return context.body(null, 204);
});

/** Why a highlight cannot be saved with these members and keywords, as the API's answer; null when it can. */
async function findHighlightError(videoId: number, memberIds: number[], keywords: string[]): Promise<{ error: string } | null> {
    const linkedMembers = await db.select().from(videoMembersTable).where(eq(videoMembersTable.videoId, videoId));
    const linkedMemberIds = linkedMembers.map((videoMember) => videoMember.memberId);
    if (memberIds.some((memberId) => !linkedMemberIds.includes(memberId))) {
        return { error: 'Highlight members must be assigned to this video.' };
    }

    const unknownKeywords = await findMissingKeywords(keywords);
    if (unknownKeywords.length > 0) {
        return unknownKeywordsError(unknownKeywords);
    }
    return null;
}

/** The members chosen for a highlight, as the API returns them. */
async function loadHighlightMembers(memberIds: number[]) {
    if (memberIds.length === 0) {
        return [];
    }
    const [members, artists] = await Promise.all([
        db.select().from(membersTable).where(inArray(membersTable.id, memberIds)),
        db.select().from(artistsTable),
    ]);
    return members.map((member) => toVideoMember(member, artists));
}

app.post('/:id/highlights', idParams(['id'], 'Video not found.'), jsonBody(highlightSchema, 'Please provide valid highlight details.'), async (context) => {
    const { id: videoId } = context.req.valid('param');

    const body = context.req.valid('json');

    const [video] = await db.select().from(videosTable).where(eq(videosTable.id, videoId)).limit(1);
    if (!video) return context.json({ error: 'Video not found.' }, 404);

    const uniqueMemberIds = [...new Set(body.memberIds)];
    const uniqueKeywords = [...new Set(body.keywords)];
    const invalidError = await findHighlightError(videoId, uniqueMemberIds, uniqueKeywords);
    if (invalidError) return context.json(invalidError, 400);

    const result = await db.transaction(async (transaction) => {
        await transaction.select({ id: videosTable.id })
            .from(videosTable)
            .where(eq(videosTable.id, videoId))
            .for('update');
        const [{ total }] = await transaction.select({ total: count() })
            .from(videoHighlightsTable)
            .where(eq(videoHighlightsTable.videoId, videoId));
        if (total >= MAX_HIGHLIGHTS_PER_VIDEO) {
            return { highlight: null, limitReached: true };
        }
        const [savedHighlight] = await transaction.insert(videoHighlightsTable).values({
            videoId,
            description: body.description,
            positionSeconds: body.positionSeconds,
            endSeconds: body.endSeconds,
            rating: body.rating,
            keywords: uniqueKeywords,
        }).returning();
        if (uniqueMemberIds.length > 0) {
            await transaction.insert(videoHighlightMembersTable).values(
                uniqueMemberIds.map((memberId) => ({ highlightId: savedHighlight.id, memberId })),
            );
        }
        return { highlight: savedHighlight, limitReached: false };
    });
    if (result.limitReached || !result.highlight) {
        return context.json({ error: `A video can have at most ${MAX_HIGHLIGHTS_PER_VIDEO} highlights.` }, 400);
    }
    const highlight = result.highlight;
    return context.json({ ...highlight, members: await loadHighlightMembers(uniqueMemberIds) }, 201);
});

app.patch('/:id/highlights/:highlightId', idParams(['id', 'highlightId'], 'Highlight not found.'), jsonBody(highlightSchema, 'Please provide valid highlight details.'), async (context) => {
    const { id: videoId, highlightId } = context.req.valid('param');

    const body = context.req.valid('json');

    const [video] = await db.select().from(videosTable).where(eq(videosTable.id, videoId)).limit(1);
    if (!video) return context.json({ error: 'Video not found.' }, 404);
    const [existingHighlight] = await db.select().from(videoHighlightsTable).where(and(
        eq(videoHighlightsTable.id, highlightId),
        eq(videoHighlightsTable.videoId, videoId),
    )).limit(1);
    if (!existingHighlight) return context.json({ error: 'Highlight not found.' }, 404);

    const uniqueMemberIds = [...new Set(body.memberIds)];
    const uniqueKeywords = [...new Set(body.keywords)];
    const invalidError = await findHighlightError(videoId, uniqueMemberIds, uniqueKeywords);
    if (invalidError) return context.json(invalidError, 400);

    const savedHighlight = await db.transaction(async (transaction) => {
        const [updatedHighlight] = await transaction.update(videoHighlightsTable).set({
            description: body.description,
            positionSeconds: body.positionSeconds,
            endSeconds: body.endSeconds,
            rating: body.rating,
            keywords: uniqueKeywords,
        }).where(and(
            eq(videoHighlightsTable.id, highlightId),
            eq(videoHighlightsTable.videoId, videoId),
        )).returning();
        await transaction.delete(videoHighlightMembersTable)
            .where(eq(videoHighlightMembersTable.highlightId, highlightId));
        if (uniqueMemberIds.length > 0) {
            await transaction.insert(videoHighlightMembersTable).values(
                uniqueMemberIds.map((memberId) => ({ highlightId, memberId })),
            );
        }
        return updatedHighlight;
    });
    if (!savedHighlight) return context.json({ error: 'Highlight not found.' }, 404);
    return context.json({ ...savedHighlight, members: await loadHighlightMembers(uniqueMemberIds) });
});

app.delete('/:id/highlights/:highlightId', idParams(['id', 'highlightId'], 'Highlight not found.'), async (context) => {
    const { id: videoId, highlightId } = context.req.valid('param');

    const deleted = await db.delete(videoHighlightsTable).where(and(
        eq(videoHighlightsTable.id, highlightId),
        eq(videoHighlightsTable.videoId, videoId),
    )).returning({ imageFile: videoHighlightsTable.imageFile });
    if (deleted.length === 0) return context.json({ error: 'Highlight not found.' }, 404);
    await removeImage(deleted[0].imageFile);
    return context.body(null, 204);
});

// Sets the picture of a highlight: a frame the extension took from the video (ADR 0027).
app.put('/:id/highlights/:highlightId/image', idParams(['id', 'highlightId'], 'Highlight not found.'), jsonBody(highlightImageSchema, 'Please provide a picture as base64.'), async (context) => {
    const { id: videoId, highlightId } = context.req.valid('param');
    const highlightMatches = and(
        eq(videoHighlightsTable.id, highlightId),
        eq(videoHighlightsTable.videoId, videoId),
    );

    const [existing] = await db.select({ imageFile: videoHighlightsTable.imageFile })
        .from(videoHighlightsTable)
        .where(highlightMatches)
        .limit(1);
    if (!existing) return context.json({ error: 'Highlight not found.' }, 404);

    const bytes = Buffer.from(context.req.valid('json').image, 'base64');
    const imageFile = await storeImage('highlights', bytes);
    if (!imageFile) {
        return context.json({ error: 'The picture must be a JPEG, PNG, WebP or GIF.' }, 400);
    }

    const updated = await db.update(videoHighlightsTable)
        .set({ imageFile })
        .where(highlightMatches)
        .returning({ id: videoHighlightsTable.id });
    if (updated.length === 0) {
        // Deleted while the picture was written: the file would belong to nothing.
        await removeImage(imageFile);
        return context.json({ error: 'Highlight not found.' }, 404);
    }
    await removeImage(existing.imageFile);
    // A frame was taken after all, so the video's frames are not blocked (ADR 0028).
    await db.update(videosTable).set({ framesBlocked: false }).where(eq(videosTable.id, videoId));
    return context.json({ imageFile });
});

// The extension cannot take frames of this video (DRM), so its highlights get no picture (ADR 0028).
app.put('/:id/frames-blocked', idParams(['id'], 'Video not found.'), async (context) => {
    const { id: videoId } = context.req.valid('param');
    const updated = await db.update(videosTable)
        .set({ framesBlocked: true })
        .where(eq(videosTable.id, videoId))
        .returning({ id: videosTable.id });
    if (updated.length === 0) {
        return context.json({ error: 'Video not found.' }, 404);
    }
    return context.body(null, 204);
});

// Refresh metadata and subtitle status for a saved video.
app.post('/:id/refresh', idParams(['id'], 'Video not found.'), youtubeRateLimit, async (context) => {
    const { id } = context.req.valid('param');

    const now = new Date();
    const refreshAvailableAt = addMinutes(now, REFRESH_COOLDOWN_MINUTES);
    const [video] = await db
        .update(videosTable)
        .set({ refreshAvailableAt })
        .where(and(
            eq(videosTable.id, id),
            or(
                isNull(videosTable.refreshAvailableAt),
                lte(videosTable.refreshAvailableAt, now),
            ),
        ))
        .returning();

    if (!video) {
        const [existingVideo] = await db
            .select({ id: videosTable.id, refreshAvailableAt: videosTable.refreshAvailableAt })
            .from(videosTable)
            .where(eq(videosTable.id, id))
            .limit(1);
        if (!existingVideo) {
            return context.json({ error: 'Video not found.' }, 404);
        }
        return cooldownResponse(context, existingVideo.refreshAvailableAt);
    }

    let metadata: VideoMetadata;
    try {
        metadata = await fetchVideoMetadata(video.url, video);
    } catch {
        return context.json({
            error: 'Video metadata could not be refreshed. YouTube is unavailable.',
        }, 502);
    }

    // Like when adding: the user sees the result right away, so subtitles
    // found here are marked as notified instead of sending ntfy.
    let subtitleNotifiedAt = video.subtitleNotifiedAt;
    if (metadata.englishSubtitles === true && !subtitleNotifiedAt) {
        subtitleNotifiedAt = new Date();
    }

    const [updatedVideo] = await db
        .update(videosTable)
        .set({ ...metadata, subtitleNotifiedAt })
        .where(eq(videosTable.id, id))
        .returning();
    if (!updatedVideo) {
        return context.json({ error: 'Video not found.' }, 404);
    }

    return context.json({
        title: updatedVideo.title,
        channelName: updatedVideo.channelName,
        channelId: updatedVideo.channelId,
        publishedAt: updatedVideo.publishedAt,
        durationSeconds: updatedVideo.durationSeconds,
        englishSubtitles: updatedVideo.englishSubtitles,
        subtitleCheckedAt: updatedVideo.subtitleCheckedAt,
        subtitleCheckFailed: updatedVideo.subtitleCheckFailed,
    });
});

// Remove one video by its database ID.
app.delete('/:id', idParams(['id'], 'Video not found.'), async (context) => {
    const { id } = context.req.valid('param');

    // The database removes the highlights with the video (cascade), but not their picture files.
    const highlightImages = await db
        .select({ imageFile: videoHighlightsTable.imageFile })
        .from(videoHighlightsTable)
        .where(eq(videoHighlightsTable.videoId, id));

    await db.transaction(async (transaction) => {
        await transaction.delete(videosTable).where(eq(videosTable.id, id));
        await deleteGroupsOfOne(transaction);
    });

    for (const highlight of highlightImages) {
        await removeImage(highlight.imageFile);
    }
    return context.body(null, 204);
});


export default app;
