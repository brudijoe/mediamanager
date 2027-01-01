import type { KeywordDto } from "@/api/keywords";
import type { VideoDto } from "@/types/types";

type KeywordOptions = Partial<KeywordDto> & {
    /** All videos of the test: those with the keyword count as uses of its first group. */
    videos?: VideoDto[];
    /** The average rating as its first group. */
    rating?: number | null;
};

/** A keyword for tests, by default one for artists that nothing uses. */
export function makeKeyword({ videos = [], rating = null, ...overrides }: KeywordOptions = {}): KeywordDto {
    const { name = "funny", groups = ["artists"] } = overrides;
    const highlights = videos.flatMap((video) => video.highlights ?? []).filter((highlight) => highlight.keywords.includes(name));
    const usedVideos = videos.filter((video) => (
        video.keywords.includes(name) || (video.highlights ?? []).some((highlight) => highlights.includes(highlight))
    ));

    return {
        id: 1,
        name,
        groups,
        videoCount: usedVideos.length,
        highlightCount: highlights.length,
        usage: groups.map((group, index) => {
            if (index > 0) {
                return { group, videoIds: [], highlightIds: [], rating: null };
            }
            return { group, videoIds: usedVideos.map((video) => video.id), highlightIds: highlights.map((highlight) => highlight.id), rating };
        }),
        ...overrides,
    };
}

const names = ["cool", "cute", "funny", "sad"];

/** A small keyword list for tests that render the keyword checkboxes. */
export const testKeywords: KeywordDto[] = names.map((name, index) => makeKeyword({ id: index + 1, name }));
