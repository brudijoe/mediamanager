import { describe, expect, it } from "vitest";
import { highlightKeywordGroups, keywordGroupNames, keywordNamesIn, videoKeywordGroups } from "./keyword-groups";

describe("keyword groups", () => {
    it.each([
        { hasArtist: true, inEntertainment: false, video: ["artists"], highlight: ["artists"] },
        { hasArtist: false, inEntertainment: false, video: ["artists"], highlight: ["artists"] },
        { hasArtist: false, inEntertainment: true, video: ["topics"], highlight: ["entertainment-highlights"] },
        // An idol in a show: what it is about and what happens between the people.
        { hasArtist: true, inEntertainment: true, video: ["topics", "artists"], highlight: ["entertainment-highlights", "artists"] },
    ])("offers $video on a video (artist: $hasArtist, Entertainment: $inEntertainment)", ({ video, highlight, ...belonging }) => {
        expect(videoKeywordGroups(belonging)).toEqual(video);
        expect(highlightKeywordGroups(belonging)).toEqual(highlight);
    });

    it("finds the keywords of a group, also those in several", () => {
        const keywords = [
            { name: "flirting", groups: ["artists" as const] },
            { name: "funny", groups: ["artists" as const, "entertainment-highlights" as const] },
            { name: "movies", groups: ["topics" as const] },
        ];

        expect(keywordNamesIn(keywords, ["artists"])).toEqual(["flirting", "funny"]);
        expect(keywordNamesIn(keywords, ["topics", "entertainment-highlights"])).toEqual(["funny", "movies"]);
    });

    it("names the groups in one order", () => {
        expect(keywordGroupNames(["topics", "artists"])).toBe("Artists, Topics");
    });
});
