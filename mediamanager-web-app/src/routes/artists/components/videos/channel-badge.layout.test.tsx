// Loads the real styles, so the width of a long name can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { makeArtist, makeChannel } from "@/testing/msw/artists";
import { ChannelBadge } from "./channel-badge";

const tripleS = makeArtist({ id: 1, name: "tripleS", youtubeChannels: [makeChannel({ id: 8 })] });
const loona = makeArtist({ id: 2, name: "LOONA", youtubeChannels: [makeChannel({ id: 9, name: "HYUNJIN" })] });

type BadgeVideo = Parameters<typeof ChannelBadge>[0]["video"];

function renderBadge(video: Partial<BadgeVideo>, artists = [tripleS, loona]) {
    render(
        <MemoryRouter>
            <div data-testid="column" style={{ width: 160 }}>
                <ChannelBadge video={{ channelName: null, artistChannelId: null, entertainmentChannelId: null, ...video }} artists={artists} />
            </div>
        </MemoryRouter>,
    );
}

describe("ChannelBadge", () => {
    it("links a saved channel to its page at the artist it belongs to", () => {
        renderBadge({ channelName: "HYUNJIN", artistChannelId: 9 });
        expect(screen.getByRole("link", { name: "HYUNJIN" })).toHaveAttribute("href", "/artists/loona/channels/hyunjin");
    });

    it("links a channel of Entertainment to its page there", () => {
        renderBadge({ channelName: "BeHaind", entertainmentChannelId: 3 });
        expect(screen.getByRole("link", { name: "BeHaind" })).toHaveAttribute("href", "/entertainment/3");
    });

    it("shows a channel that is not saved, or missing, without a link", () => {
        renderBadge({ channelName: "KBS Kpop" });
        renderBadge({});
        expect(screen.getByText("KBS Kpop")).toBeInTheDocument();
        expect(screen.getByText("Channel unavailable")).toBeInTheDocument();
        expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });

    it("wraps a long name instead of cutting it off", () => {
        const name = "1theK Originals - 원더케이 오리지널 with a very long name";
        const artist = makeArtist({ id: 4, name: "1theK", youtubeChannels: [makeChannel({ id: 11 })] });
        renderBadge({ channelName: name, artistChannelId: 11 }, [artist]);

        const link = screen.getByRole("link", { name });
        expect(link.getBoundingClientRect().width).toBeLessThanOrEqual(160);
        expect(link.scrollWidth).toBeLessThanOrEqual(link.clientWidth);
        expect(link.scrollHeight).toBeLessThanOrEqual(link.clientHeight);
        expect(link.getBoundingClientRect().height).toBeGreaterThan(20);
    });
});
