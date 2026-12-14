import { describe, expect, it } from "vitest";
import { makeArtist } from "@/testing/msw/artists";
import { findArtistByChannelName } from "./artist-by-channel";

function channel(name: string, id: number) {
    return { id, artistId: 0, name, url: `https://www.youtube.com/@${id}`, createdAt: "", updatedAt: "" };
}

const triples = makeArtist({ id: 4, name: "tripleS", youtubeChannels: [channel("tripleS official", 1)] });
const aespa = makeArtist({ id: 3, name: "aespa", youtubeChannels: [channel("aespa", 2)] });

describe("findArtistByChannelName", () => {
    it("finds the artist with this channel, ignoring case", () => {
        expect(findArtistByChannelName([triples, aespa], "TripleS Official")?.id).toBe(4);
    });

    it("finds nothing for other channels or a missing name", () => {
        expect(findArtistByChannelName([triples, aespa], "Workman")).toBeUndefined();
        expect(findArtistByChannelName([triples, aespa], null)).toBeUndefined();
    });

    it("does not guess when two artists share the channel", () => {
        const subUnit = makeArtist({ id: 5, name: "Sub unit", youtubeChannels: [channel("tripleS official", 3)] });
        expect(findArtistByChannelName([triples, subUnit], "tripleS official")).toBeUndefined();
    });
});
