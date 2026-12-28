import { describe, expect, test } from "vitest";
import { makeNewVideo } from "@/testing/msw/new-videos";
import { groupByArtist } from "./video-groups";

const triples = { id: 1, name: "tripleS" };
const artms = { id: 2, name: "ARTMS" };

function groupsOf(videos: ReturnType<typeof makeNewVideo>[]) {
    return groupByArtist(videos).map((group) => [group.name, group.videos.map((video) => video.title)]);
}

describe("groupByArtist", () => {
    test("puts the channels of an artist together, artists by name and Entertainment last", () => {
        expect(groupsOf([
            makeNewVideo({ title: "Show", artists: [], channelName: "BeHaind" }),
            makeNewVideo({ title: "Official", artists: [triples] }),
            makeNewVideo({ title: "Moon", artists: [artms] }),
            makeNewVideo({ title: "Fan", artists: [triples], channelName: "Cosmos" }),
        ])).toEqual([["ARTMS", ["Moon"]], ["tripleS", ["Official", "Fan"]], ["Entertainment", ["Show"]]]);
    });

    test("lists a video of two artists only once", () => {
        expect(groupsOf([
            makeNewVideo({ title: "Both", artists: [triples, artms] }),
            makeNewVideo({ title: "Both again", artists: [artms, triples] }),
        ])).toEqual([["ARTMS, tripleS", ["Both", "Both again"]]]);
    });
});
