import { asc } from 'drizzle-orm';
import { db } from '../db/index.js';
import {
    entertainmentChannelsTable,
    videoHighlightMembersTable,
    videoHighlightsTable,
    videoMembersTable,
    videosTable,
} from '../db/schema.js';

/** A video with its highlights, as far as it decides how keywords are used and who is in it. */
export type TaggedVideo = {
    id: number;
    status: string;
    rating: number | null;
    artistId: number | null;
    inEntertainment: boolean;
    keywords: string[];
    memberIds: number[];
    highlights: { id: number; keywords: string[]; memberIds: number[] }[];
};

export async function loadTaggedVideos(): Promise<TaggedVideo[]> {
    const [videos, videoMembers, highlights, highlightMembers, entertainmentChannels] = await Promise.all([
        db.select({
            id: videosTable.id,
            status: videosTable.status,
            rating: videosTable.rating,
            artistId: videosTable.artistId,
            channelId: videosTable.channelId,
            keywords: videosTable.keywords,
        }).from(videosTable).orderBy(asc(videosTable.id)),
        db.select().from(videoMembersTable),
        db.select({ id: videoHighlightsTable.id, videoId: videoHighlightsTable.videoId, keywords: videoHighlightsTable.keywords })
            .from(videoHighlightsTable).orderBy(asc(videoHighlightsTable.id)),
        db.select().from(videoHighlightMembersTable),
        db.select({ youtubeChannelId: entertainmentChannelsTable.youtubeChannelId }).from(entertainmentChannelsTable),
    ]);

    return videos.map(({ channelId, ...video }) => ({
        ...video,
        inEntertainment: entertainmentChannels.some((channel) => channel.youtubeChannelId === channelId),
        memberIds: videoMembers
            .filter((videoMember) => videoMember.videoId === video.id)
            .map((videoMember) => videoMember.memberId),
        highlights: highlights
            .filter((highlight) => highlight.videoId === video.id)
            .map((highlight) => ({
                id: highlight.id,
                keywords: highlight.keywords,
                memberIds: highlightMembers
                    .filter((highlightMember) => highlightMember.highlightId === highlight.id)
                    .map((highlightMember) => highlightMember.memberId),
            })),
    }));
}
