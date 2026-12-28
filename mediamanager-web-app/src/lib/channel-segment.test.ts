import { describe, expect, it } from "vitest";
import { channelPath, channelSegment, findChannelBySegment, subscribedChannelPath } from "./channel-segment";

const behaind = { id: 1, name: "BeHaind" };
const channels = [behaind, { id: 2, name: "Same" }, { id: 3, name: "same" }, { id: 4, name: "★" }];

describe("channelSegment", () => {
    it("is the name, or the id when the name does not identify the channel", () => {
        expect(channels.map((channel) => channelSegment(channel, channels))).toEqual(["behaind", "2", "3", "4"]);
    });
});

describe("findChannelBySegment", () => {
    it("finds a channel by its name in any case and by its id", () => {
        expect(findChannelBySegment(channels, "BeHaind")).toBe(behaind);
        expect(findChannelBySegment(channels, "1")).toBe(behaind);
        expect(findChannelBySegment(channels, "3")?.id).toBe(3);
        expect(findChannelBySegment(channels, "same")?.id).toBe(2);
        expect(findChannelBySegment(channels, "nobody")).toBeUndefined();
    });
});

describe("channelPath", () => {
    const artist = { name: "tripleS", youtubeChannels: channels };

    it("has the channel's name, or its id when the name is shared or not loaded yet", () => {
        expect([1, 2, 99].map((id) => channelPath(artist, id))).toEqual([
            "/artists/triples/channels/behaind",
            "/artists/triples/channels/2",
            "/artists/triples/channels/99",
        ]);
    });
});

describe("subscribedChannelPath", () => {
    it("leads below the artist, or to Entertainment without one", () => {
        expect(subscribedChannelPath("tripleS official", "tripleS")).toBe("/artists/triples/channels/triples-official");
        expect(subscribedChannelPath("BeHaind", undefined)).toBe("/entertainment/behaind");
    });
});
