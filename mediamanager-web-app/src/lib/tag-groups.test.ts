import { describe, expect, it } from "vitest";
import { makeHighlight, testVideo } from "@/testing/video-fixtures";
import { highlightTags, offeredGroups, tagFields, tagNamesIn, videoTags } from "./tag-groups";

const tags = [
    { name: "flirting", groups: ["artists" as const] },
    { name: "funny", groups: ["artists" as const, "entertainment-highlights" as const] },
    { name: "movies", groups: ["topics" as const] },
    { name: "plot twist", groups: ["entertainment-highlights" as const] },
];
const artistVideo = { hasArtist: true, inEntertainment: false };
const show = { hasArtist: false, inEntertainment: true };
const showWithIdols = { hasArtist: true, inEntertainment: true };

describe("offeredGroups", () => {
    it.each([
        { ...artistVideo, video: ["artists"], highlight: ["artists"] },
        { hasArtist: false, inEntertainment: false, video: ["artists"], highlight: ["artists"] },
        { ...show, video: ["topics"], highlight: ["entertainment-highlights"] },
        // An idol in a show: what it is about and what happens between the people.
        { ...showWithIdols, video: ["topics", "artists"], highlight: ["entertainment-highlights", "artists"] },
    ])("offers $video on a video (artist: $hasArtist, Entertainment: $inEntertainment)", ({ video, highlight, ...belonging }) => {
        expect(offeredGroups("video", belonging)).toEqual(video);
        expect(offeredGroups("highlight", belonging)).toEqual(highlight);
    });
});

describe("tagNamesIn", () => {
    it("finds the tags of a group, also those in several", () => {
        expect(tagNamesIn(tags, "artists")).toEqual(["flirting", "funny"]);
        expect(tagNamesIn(tags, "entertainment-highlights")).toEqual(["funny", "plot twist"]);
    });
});

describe("tagFields", () => {
    it("shows a tag of both kinds in one field only", () => {
        const fields = tagFields({ item: "highlight", belonging: showWithIdols, tags, selected: ["funny", "flirting"] });

        expect(fields).toEqual([
            { group: "entertainment-highlights", names: ["funny", "plot twist"], selected: ["funny"], locked: [] },
            { group: "artists", names: ["flirting"], selected: ["flirting"], locked: [] },
        ]);
    });

    it("keeps an older keyword removable after the video came to Entertainment", () => {
        const fields = tagFields({ item: "video", belonging: show, tags, selected: ["flirting", "movies"] });

        expect(fields).toEqual([
            { group: "topics", names: ["movies"], selected: ["movies"], locked: [] },
            { group: "artists", names: ["flirting"], selected: ["flirting"], locked: [] },
        ]);
    });

    it("shows a topic only as a topic, also when a highlight has it", () => {
        const [topics, keywords] = tagFields({ item: "video", belonging: showWithIdols, tags, selected: ["movies"], highlightTags: ["movies"] });

        expect(topics.selected).toEqual(["movies"]);
        expect(keywords.names).not.toContain("movies");
    });

    it("locks the keywords of an artist's highlights, but not the moments of a show", () => {
        const [keywords] = tagFields({ item: "video", belonging: artistVideo, tags, selected: [], highlightTags: ["funny"] });
        const [, showKeywords] = tagFields({ item: "video", belonging: showWithIdols, tags, selected: [], highlightTags: ["funny", "flirting"] });

        expect(keywords.locked).toEqual(["funny"]);
        expect(showKeywords.locked).toEqual(["flirting"]);
    });
});

describe("the tags a page shows", () => {
    const highlight = makeHighlight({ keywords: ["plot twist"] });
    const showVideo = { ...testVideo, artistId: null, entertainmentChannelId: 3, keywords: ["movies"], highlights: [highlight] };

    it("sorts a show's tags into topics and moments", () => {
        expect(videoTags(showVideo, tags)).toEqual([
            { group: "topics", names: ["movies"] },
            { group: "entertainment-highlights", names: ["plot twist"] },
        ]);
        expect(highlightTags(showVideo, highlight, tags)).toEqual([{ group: "entertainment-highlights", names: ["plot twist"] }]);
    });

    it("waits for the list of tags only in Entertainment, where it decides the kind", () => {
        expect(videoTags(showVideo, undefined)).toEqual([]);
        expect(highlightTags(showVideo, highlight, undefined)).toEqual([]);
        expect(videoTags({ ...testVideo, keywords: ["cute"] }, undefined)).toEqual([{ group: "artists", names: ["cute"] }]);
    });

    it("keeps the row of the video's own kind without any tag, but not a highlight's", () => {
        const video = { ...testVideo, keywords: [], highlights: [] };

        expect(videoTags(video, tags)).toEqual([{ group: "artists", names: [] }]);
        expect(highlightTags(video, { ...highlight, keywords: [] }, tags)).toEqual([]);
    });
});
