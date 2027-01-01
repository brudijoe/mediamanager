import { describe, expect, test } from "vitest";
import { makeAlbum } from "@/testing/album-fixtures";
import { makeNewVideo } from "@/testing/msw/new-videos";
import { testVideo } from "@/testing/video-fixtures";
import { albumOwner, type ArtistGroup, groupByArtist, newVideoOwner, videoOwner } from "./artist-groups";

const triples = { id: 1, name: "tripleS" };
const artms = { id: 2, name: "ARTMS" };

function titlesByName(groups: Array<ArtistGroup<{ title: string | null }>>) {
    return groups.map((group) => [group.owner.name, group.items.map((item) => item.title)]);
}

describe("groupByArtist", () => {
    test("puts the channels of an artist together, artists by name and Entertainment last", () => {
        expect(titlesByName(groupByArtist([
            makeNewVideo({ title: "Show", artists: [], channelName: "BeHaind" }),
            makeNewVideo({ title: "Official", artists: [triples] }),
            makeNewVideo({ title: "Moon", artists: [artms] }),
            makeNewVideo({ title: "Fan", artists: [triples], channelName: "Cosmos" }),
        ], newVideoOwner))).toEqual([["ARTMS", ["Moon"]], ["tripleS", ["Official", "Fan"]], ["Entertainment", ["Show"]]]);
    });

    test("lists a video of two artists only once", () => {
        expect(titlesByName(groupByArtist([
            makeNewVideo({ title: "Both", artists: [triples, artms] }),
            makeNewVideo({ title: "Both again", artists: [artms, triples] }),
        ], newVideoOwner))).toEqual([["ARTMS, tripleS", ["Both", "Both again"]]]);
    });

    test("puts saved videos that belong to nobody yet behind Entertainment", () => {
        expect(titlesByName(groupByArtist([
            { ...testVideo, title: "Link", artists: [] },
            { ...testVideo, title: "Show", artists: [], entertainmentChannelId: 3 },
            { ...testVideo, title: "Official", artists: [triples] },
        ], videoOwner))).toEqual([["tripleS", ["Official"]], ["Entertainment", ["Show"]], ["Unknown artist", ["Link"]]]);
    });

    test("groups albums by the saved artist, else by the name from YouTube Music", () => {
        expect(titlesByName(groupByArtist([
            makeAlbum({ title: "Saved", artistId: 4, artistName: "TRIPLES" }),
            makeAlbum({ title: "Not saved", artistName: "Yves" }),
            makeAlbum({ title: "Found by name" }),
            makeAlbum({ title: "Not saved either", artistName: "Yves" }),
        ], albumOwner))).toEqual([["tripleS", ["Saved", "Found by name"]], ["Yves", ["Not saved", "Not saved either"]]]);
    });
});
