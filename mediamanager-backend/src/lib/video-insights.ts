import { keywordRating } from './average-rating.js';
import type { KeywordGroup } from './keywords.js';
import type { TaggedVideo } from './tagged-videos.js';

// What the videos say about an artist or a member (ADR 0055).

type Keyword = { name: string; groups: KeywordGroup[] };

type KeywordCount = {
    name: string;
    videoCount: number;
    rating: number | null;
};

export type MemberInsights = {
    videoCount: number;
    highlightCount: number;
    keywords: Array<{ name: string; videoCount: number }>;
};

/** The keywords on the video or its highlights, each once. Leaves out the topics and moments of a show: they are not about the people in it. */
function keywordsAboutPeople(video: TaggedVideo, allKeywords: Keyword[]): Set<string> {
    const highlightKeywords = video.highlights.flatMap((highlight) => highlight.keywords);
    if (!video.inEntertainment) {
        return new Set([...video.keywords, ...highlightKeywords]);
    }

    const isInGroup = (name: string, group: KeywordGroup) =>
        allKeywords.some((keyword) => keyword.name === name && keyword.groups.includes(group));
    return new Set([
        ...video.keywords.filter((name) => !isInGroup(name, 'topics')),
        ...highlightKeywords.filter((name) => !isInGroup(name, 'entertainment-highlights')),
    ]);
}

/** How many videos have each keyword and their average rating, most frequent first, ties by name. */
export function countKeywords(videos: TaggedVideo[], allKeywords: Keyword[]): KeywordCount[] {
    const videosByKeyword = new Map<string, TaggedVideo[]>();
    for (const video of videos) {
        for (const name of keywordsAboutPeople(video, allKeywords)) {
            videosByKeyword.set(name, [...(videosByKeyword.get(name) ?? []), video]);
        }
    }

    return [...videosByKeyword]
        .map(([name, keywordVideos]) => ({
            name,
            videoCount: keywordVideos.length,
            rating: keywordRating(keywordVideos),
        }))
        .sort((first, second) => second.videoCount - first.videoCount || first.name.localeCompare(second.name));
}

/**
 * The videos a member is in, whatever their status and artist: tagged on the video or on one of its
 * highlights. Only their own highlights count, also for the keywords: a scene of others says nothing about them.
 */
export function findMemberInsights(memberId: number, videos: TaggedVideo[], allKeywords: Keyword[]): MemberInsights {
    const memberVideos: TaggedVideo[] = [];
    for (const video of videos) {
        const highlights = video.highlights.filter((highlight) => highlight.memberIds.includes(memberId));
        if (video.memberIds.includes(memberId) || highlights.length > 0) {
            memberVideos.push({ ...video, highlights });
        }
    }

    return {
        videoCount: memberVideos.length,
        highlightCount: memberVideos.flatMap((video) => video.highlights).length,
        // Without the rating: most of a member's videos show the whole group, so it says little about them.
        keywords: countKeywords(memberVideos, allKeywords).map(({ name, videoCount }) => ({ name, videoCount })),
    };
}
