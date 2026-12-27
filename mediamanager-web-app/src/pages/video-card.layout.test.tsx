// Loads the real styles, so layout, hit testing, hover, and colors can be checked in the browser.
// The other card tests live in video-card.test.tsx and run without them.
import "@/index.css";
import { render, screen, waitFor, within } from "@testing-library/react";
import { userEvent as browserUserEvent } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import { testVideo as video } from "@/testing/video-fixtures";
import type { VideoDto } from "@/types/types";
import { VideoCard } from "./video-card";

function renderCard(videoOverrides: Partial<VideoDto>) {
    render(
        <VideoCard
            video={{ ...video, ...videoOverrides }}
            fetchedAt={Date.now()}
            isDeleting={false}
            deleteError={null}
            isRefreshing={false}
            refreshError={null}
            isSavingDetails={false}
            detailsError={null}
            onOpenDelete={vi.fn()}
            onDelete={vi.fn()}
            onRefresh={vi.fn()}
            onSaveDetails={vi.fn()}
        />,
    );
}

/** The YouTube red as the browser computes it, to compare against other computed colors. */
function youtubeRed() {
    const reference = document.createElement("div");
    // The theme variable, not the class: Tailwind only creates classes that the app uses.
    reference.style.backgroundColor = "var(--color-youtube)";
    document.body.append(reference);
    const color = getComputedStyle(reference).backgroundColor;
    reference.remove();
    return color;
}

describe("VideoCard layout", () => {
    it("keeps the thumbnails of two cards side by side at the same height, however long the titles are", () => {
        const cardProps = {
            fetchedAt: Date.now(),
            isDeleting: false,
            deleteError: null,
            isRefreshing: false,
            refreshError: null,
            isSavingDetails: false,
            detailsError: null,
            onOpenDelete: vi.fn(),
            onDelete: vi.fn(),
            onRefresh: vi.fn(),
            onSaveDetails: vi.fn(),
        };
        // Same columns as two Watching cards on a wide screen.
        render(
            <div className="grid w-[900px] grid-cols-2 gap-3">
                <VideoCard {...cardProps} video={{ ...video, id: 1, title: "Short" }} />
                <VideoCard
                    {...cardProps}
                    video={{ ...video, id: 2, title: "A very long title that needs several lines in a card of this width ".repeat(3) }}
                />
            </div>,
        );

        const [first, second] = screen.getAllByTestId("video-card-thumbnail");
        expect(second.getBoundingClientRect().top).toBeCloseTo(first.getBoundingClientRect().top, 0);
    });

    it("uses the YouTube red for the watch progress bar", () => {
        renderCard({ status: "watching", positionSeconds: 60 });

        const indicator = screen.getByRole("progressbar", { name: "Watch progress" })
            .querySelector("[data-slot=progress-indicator]") as HTMLElement;
        expect(youtubeRed()).not.toBe("rgba(0, 0, 0, 0)");
        expect(getComputedStyle(indicator).backgroundColor).toBe(youtubeRed());
    });

    describe("timeline", () => {
        function timelineTrack() {
            return screen.getByRole("progressbar", { name: "Watch progress" })
                .querySelector("[data-slot=progress-track]") as HTMLElement;
        }

        it("catches hover and clicks on the bar itself, while the area above it belongs to the play button", () => {
            renderCard({ status: "watching", positionSeconds: 60 });
            const playButton = screen.getByRole("button", { name: "Play First video" });
            const timeline = screen.getByRole("slider", { name: "Watch from" });
            const statusSelect = screen.getByRole("combobox", { name: "Change status" });
            const { top, left, width, height, bottom } = timelineTrack().getBoundingClientRect();
            const x = left + width / 2;

            expect(timeline).toContainElement(document.elementFromPoint(x, top + height / 2) as HTMLElement);
            // A bit of room around the thin bar, so it is easy to hit.
            expect(timeline).toContainElement(document.elementFromPoint(x, top - 4) as HTMLElement);
            expect(timeline).toContainElement(document.elementFromPoint(x, bottom + 2) as HTMLElement);
            expect(playButton).toContainElement(
                document.elementFromPoint(x, timeline.getBoundingClientRect().top - 2) as HTMLElement,
            );
            // The controls below the timeline still catch their own clicks.
            const select = statusSelect.getBoundingClientRect();
            expect(statusSelect).toContainElement(
                document.elementFromPoint(select.left + select.width / 2, select.top + select.height / 2) as HTMLElement,
            );
        });

        it("keeps the edges around the controls row out of the play area", () => {
            renderCard({ status: "watching", positionSeconds: 60 });
            const playButton = screen.getByRole("button", { name: "Play First video" });
            const thumbnail = screen.getByTestId("video-card-thumbnail").getBoundingClientRect();
            const belowTimeline = timelineTrack().getBoundingClientRect().bottom + 1;

            const edgePoints = [
                { x: thumbnail.left + 1, y: belowTimeline },
                { x: thumbnail.right - 1, y: belowTimeline },
                { x: thumbnail.left + 1, y: thumbnail.bottom - 1 },
                { x: thumbnail.left + thumbnail.width / 2, y: thumbnail.bottom - 1 },
                { x: thumbnail.right - 1, y: thumbnail.bottom - 1 },
            ];
            for (const { x, y } of edgePoints) {
                expect(playButton).not.toContainElement(document.elementFromPoint(x, y) as HTMLElement);
            }
        });

        it("doubles the timeline height upwards while the timeline is hovered", async () => {
            renderCard({ status: "watching", positionSeconds: 60 });
            const track = timelineTrack();
            const before = track.getBoundingClientRect();

            // Hovering the play button no longer touches the timeline.
            await browserUserEvent.hover(screen.getByRole("button", { name: "Play First video" }));
            expect(track.getBoundingClientRect().height).toBeCloseTo(before.height, 0);

            // The real browser mouse, because only it triggers the CSS :hover state.
            await browserUserEvent.hover(screen.getByRole("slider", { name: "Watch from" }));
            // Wait for the transition to finish before measuring.
            await waitFor(() => expect(track.getBoundingClientRect().height).toBeCloseTo(before.height * 2, 0));
            expect(track.getBoundingClientRect().bottom).toBeCloseTo(before.bottom, 0);
        });

        it("shows the time under the mouse above the bar", async () => {
            renderCard({ status: "watching", positionSeconds: 60 });
            const timeline = screen.getByRole("slider", { name: "Watch from" });
            const track = timelineTrack().getBoundingClientRect();
            const timelineBox = timeline.getBoundingClientRect();
            expect(screen.queryByTestId("timeline-time")).not.toBeInTheDocument();

            // Halfway through 26:33 (1593 s) is 13:17.
            await browserUserEvent.hover(timeline, {
                position: { x: track.left - timelineBox.left + track.width / 2, y: timelineBox.height / 2 },
            });

            const bubble = await screen.findByTestId("timeline-time");
            expect(bubble).toHaveTextContent("13:17");
            const bubbleBox = bubble.getBoundingClientRect();
            expect(bubbleBox.bottom).toBeLessThanOrEqual(track.top);
            expect(bubbleBox.left + bubbleBox.width / 2).toBeCloseTo(track.left + track.width / 2, 0);
        });

        it.each([
            ["start", "00:00"],
            ["end", "26:33"],
        ])("keeps the time inside the thumbnail with a gap at the %s", async (edge, time) => {
            renderCard({ status: "watching", positionSeconds: 60 });
            const timeline = screen.getByRole("slider", { name: "Watch from" });
            const thumbnail = screen.getByTestId("video-card-thumbnail").getBoundingClientRect();
            const timelineBox = timeline.getBoundingClientRect();
            const x = edge === "start" ? 1 : timelineBox.width - 1;

            await browserUserEvent.hover(timeline, { position: { x, y: timelineBox.height / 2 } });

            const bubble = await screen.findByTestId("timeline-time");
            expect(bubble).toHaveTextContent(time);
            const bubbleBox = bubble.getBoundingClientRect();
            expect(bubbleBox.left).toBeGreaterThanOrEqual(thumbnail.left + 8 - 0.5);
            expect(bubbleBox.right).toBeLessThanOrEqual(thumbnail.right - 8 + 0.5);
        });

        it("asks to watch from the clicked time on YouTube", async () => {
            renderCard({ status: "watching", positionSeconds: 60 });
            const timeline = screen.getByRole("slider", { name: "Watch from" });
            const track = timelineTrack().getBoundingClientRect();
            const timelineBox = timeline.getBoundingClientRect();

            await browserUserEvent.click(timeline, {
                position: { x: track.left - timelineBox.left + track.width / 2, y: timelineBox.height / 2 },
            });

            const dialog = await screen.findByRole("dialog", { name: "Watch on YouTube?" });
            expect(within(dialog).getByRole("link", { name: "Continue to YouTube" })).toHaveAttribute("href", "https://youtube.com/watch?v=first&t=797");
        });

        it("turns the play icon red while the play area is hovered", async () => {
            renderCard({ status: "watching", positionSeconds: 60 });
            const playButton = screen.getByRole("button", { name: "Play First video" });
            const playIcon = playButton.querySelector("svg")?.parentElement as HTMLElement;
            expect(getComputedStyle(playIcon).backgroundColor).not.toBe(youtubeRed());

            // The real browser mouse, because only it triggers the CSS :hover state.
            await browserUserEvent.hover(playButton);
            await expect.poll(() => getComputedStyle(playIcon).backgroundColor).toBe(youtubeRed());
        });
    });
});
