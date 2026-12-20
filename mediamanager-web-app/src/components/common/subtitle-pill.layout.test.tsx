// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SubtitlePill } from "./subtitle-pill";

function Pill({ englishSubtitles }: { englishSubtitles: boolean }) {
    return (
        <SubtitlePill
            englishSubtitles={englishSubtitles}
            subtitleCheckFailed={false}
            subtitlesNeeded
            isRefreshing={false}
            refreshAvailableAt={0}
            onRefresh={vi.fn()}
        />
    );
}

describe("SubtitlePill", () => {
    it("is as tall as the refresh button, although it is not clickable", () => {
        // Side by side, like two cards in the list: one with subtitles, one without.
        render(
            <>
                <Pill englishSubtitles />
                <Pill englishSubtitles={false} />
            </>,
        );

        const pill = screen.getByRole("img", { name: "English subtitles available" });
        const button = screen.getByRole("button", { name: /Refresh subtitles/ });

        expect(pill.getBoundingClientRect().height).toBe(button.getBoundingClientRect().height);
        // Only the card without subtitles offers a refresh.
        expect(screen.getAllByRole("button")).toHaveLength(1);
    });
});
