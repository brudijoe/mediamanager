import type { KeywordDto } from "@/api/keywords";

const names = ["cool", "cute", "funny", "sad"];

/** A small keyword list for tests that render the keyword checkboxes. */
export const testKeywords: KeywordDto[] = names.map((name, index) => ({
    id: index + 1,
    name,
    groups: ["artists"],
    videoCount: 0,
    highlightCount: 0,
}));
