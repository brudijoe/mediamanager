import { describe, expect, it } from "vitest";
import { makeArtist } from "@/testing/msw/artists";
import { trackPerformers, type TrackPerformer } from "./track-performers";

const yves = makeArtist({ id: 3, name: "Yves" });
const stayc = makeArtist({ id: 2, name: "STAYC" });
const artists = [yves, stayc];

// Names only, so the expectations stay short.
function names(performers: TrackPerformer[]): string[] {
    return performers.map((performer) => {
        if (performer.kind === "artist") return `artist:${performer.artist.name}`;
        return `name:${performer.name}`;
    });
}

describe("trackPerformers", () => {
    it("is the album's artist for a song without guests", () => {
        expect(names(trackPerformers("Polaroid", "Yves", yves, artists))).toEqual(["artist:Yves"]);
    });

    it("is the name from YouTube Music when the album's artist is not saved", () => {
        expect(names(trackPerformers("Polaroid", "Unknown", undefined, artists))).toEqual(["name:Unknown"]);
    });

    it("adds the featured artist after the album's artist", () => {
        expect(names(trackPerformers("Too Much (feat. AKRIILA)", "Yves", yves, artists)))
            .toEqual(["artist:Yves", "name:AKRIILA"]);
    });

    it("understands ft. and featuring, in round or square brackets", () => {
        expect(names(trackPerformers("Song [ft. AKRIILA]", "Yves", yves, artists))).toEqual(["artist:Yves", "name:AKRIILA"]);
        expect(names(trackPerformers("Song (Featuring AKRIILA)", "Yves", yves, artists))).toEqual(["artist:Yves", "name:AKRIILA"]);
    });

    it("splits several guests and finds the saved ones", () => {
        expect(names(trackPerformers("Song (feat. stayc & AKRIILA, Someone)", "Yves", yves, artists)))
            .toEqual(["artist:Yves", "artist:STAYC", "name:AKRIILA", "name:Someone"]);
    });

    // Unit songs name members in brackets, which this does not read: only guests from outside.
    it("ignores other brackets in the title", () => {
        expect(names(trackPerformers("Find ( Sieun & Seeun & J )", "STAYC", stayc, artists))).toEqual(["artist:STAYC"]);
        expect(names(trackPerformers("Fifth (Remix)", "STAYC", stayc, artists))).toEqual(["artist:STAYC"]);
    });
});
