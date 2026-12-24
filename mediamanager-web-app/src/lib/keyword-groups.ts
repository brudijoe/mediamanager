import type { components } from "@/api/generated/openapi";

type Keyword = components["schemas"]["Keyword"];
export type KeywordGroup = components["schemas"]["KeywordGroup"];

/** Where a keyword is offered (ADR 0036), in the order the app lists the groups. */
export const KEYWORD_GROUPS: { value: KeywordGroup; label: string }[] = [
    { value: "artists", label: "Artists" },
    { value: "topics", label: "Topics" },
    { value: "entertainment-highlights", label: "Entertainment highlights" },
];

/** The labels of a keyword's groups, e.g. "Artists, Topics". */
export function keywordGroupNames(groups: KeywordGroup[]): string {
    return KEYWORD_GROUPS
        .filter((group) => groups.includes(group.value))
        .map((group) => group.label)
        .join(", ");
}

type Belonging = {
    hasArtist: boolean;
    inEntertainment: boolean;
};

// The keywords about people fit everything with an artist. A video that belongs to nothing
// yet gets them, too, like before Entertainment existed.
function offersArtistKeywords({ hasArtist, inEntertainment }: Belonging): boolean {
    return hasArtist || !inEntertainment;
}

/** The groups to choose from for a video. */
export function videoKeywordGroups(belonging: Belonging): KeywordGroup[] {
    const groups: KeywordGroup[] = [];
    if (belonging.inEntertainment) {
        groups.push("topics");
    }
    if (offersArtistKeywords(belonging)) {
        groups.push("artists");
    }
    return groups;
}

/** The groups to choose from for a highlight of a video. */
export function highlightKeywordGroups(belonging: Belonging): KeywordGroup[] {
    const groups: KeywordGroup[] = [];
    if (belonging.inEntertainment) {
        groups.push("entertainment-highlights");
    }
    if (offersArtistKeywords(belonging)) {
        groups.push("artists");
    }
    return groups;
}

/** The names of the keywords in at least one of the groups, in the order of the list. */
export function keywordNamesIn(keywords: Pick<Keyword, "name" | "groups">[], groups: KeywordGroup[]): string[] {
    return keywords
        .filter((keyword) => keyword.groups.some((group) => groups.includes(group)))
        .map((keyword) => keyword.name);
}
