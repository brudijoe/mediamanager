// Loads the real styles, so the distance between the rows can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { Badge } from "@/components/ui/badge";
import { makeArtist, makeChannel } from "@/testing/msw/artists";
import { ChannelBadge } from "@/routes/artists/components/videos/channel-badge";
import { OtherGroups } from "@/routes/artists/components/members/other-groups";
import { DetailRow, FactsCard } from "./detail-card";
import { SystemFact, SystemFacts } from "./system-card";

/** Distance from each label to the next one. */
function rowDistances() {
    const tops = screen.getAllByRole("term").map((label) => label.getBoundingClientRect().top);
    return tops.slice(1).map((top, index) => top - tops[index]);
}

describe("fact rows", () => {
    it("have the same distance with text, a badge, a linked channel and a list of badges", () => {
        const tripleS = makeArtist({ name: "tripleS", youtubeChannels: [makeChannel({ name: "tripleS official" })] });
        render(
            <MemoryRouter>
                <FactsCard>
                    <DetailRow label="Published">29.11.2026</DetailRow>
                    <DetailRow label="Rating"><Badge>10</Badge></DetailRow>
                    <DetailRow label="Channel">
                        <ChannelBadge video={{ channelName: "tripleS official", entertainmentChannelId: null }} artist={tripleS} artists={[tripleS]} />
                    </DetailRow>
                    <DetailRow label="Other groups">
                        <OtherGroups
                            otherGroups={[{ artistId: 2, artistName: "ARTMS", artistStatus: "active", memberName: "HeeJin", memberStatus: "active" }]}
                            withVideos
                        />
                    </DetailRow>
                    <DetailRow label="Video title">Dance Practice</DetailRow>
                </FactsCard>
            </MemoryRouter>,
        );

        // 20px for the line and 8px between the rows.
        expect(rowDistances()).toEqual([28, 28, 28, 28]);
    });

    it("have the same distance on the System pages", () => {
        render(
            <SystemFacts>
                <SystemFact label="Version">1.0.0</SystemFact>
                <SystemFact label="Database"><Badge>online</Badge></SystemFact>
                <SystemFact label="Last backup">2 hours ago</SystemFact>
                <SystemFact label="Backend">online</SystemFact>
            </SystemFacts>,
        );

        const [first, ...others] = rowDistances();
        expect(others).toEqual([first, first]);
    });
});
