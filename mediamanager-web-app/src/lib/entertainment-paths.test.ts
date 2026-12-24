import { describe, expect, it } from "vitest";
import { channelSegment, findChannelBySegment } from "./entertainment-paths";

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
        expect(findChannelBySegment(channels, "nobody")).toBeUndefined();
    });
});
