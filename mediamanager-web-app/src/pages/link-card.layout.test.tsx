// Loads the real styles, so layout, hit testing, hover, and colors can be checked in the browser.
// The other card tests live in link-card.test.tsx and run without them.
import "@/index.css";
import { render, screen, waitFor } from "@testing-library/react";
import { userEvent as browserUserEvent } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import { testLink as link } from "@/testing/link-fixtures";
import type { LinkDto } from "@/types/types";
import { LinkCard } from "./link-card";

function renderCard(linkOverrides: Partial<LinkDto>) {
    render(
        <LinkCard
            link={{ ...link, ...linkOverrides }}
            fetchedAt={Date.now()}
            isDeleting={false}
            isRefreshing={false}
            refreshError={null}
            isSavingDetails={false}
            detailsError={null}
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

describe("LinkCard layout", () => {
    it("uses the YouTube red for the watch progress bar", () => {
        renderCard({ status: "watching", positionSeconds: 60 });

        const indicator = screen.getByRole("progressbar", { name: "Watch progress" })
            .querySelector("[data-slot=progress-indicator]") as HTMLElement;
        expect(youtubeRed()).not.toBe("rgba(0, 0, 0, 0)");
        expect(getComputedStyle(indicator).backgroundColor).toBe(youtubeRed());
    });

    describe("timeline", () => {
        it("lets hover and clicks on the timeline and above it reach the play button", () => {
            renderCard({ status: "watching", positionSeconds: 60 });
            const playButton = screen.getByRole("button", { name: "Play First video" });
            const statusSelect = screen.getByRole("combobox", { name: "Change status" });
            const track = screen.getByRole("progressbar", { name: "Watch progress" })
                .querySelector("[data-slot=progress-track]") as HTMLElement;
            const { top, left, width, height } = track.getBoundingClientRect();
            const x = left + width / 2;

            expect(playButton).toContainElement(document.elementFromPoint(x, top + height / 2) as HTMLElement);
            expect(playButton).toContainElement(document.elementFromPoint(x, top - 4) as HTMLElement);
            // The controls below the timeline still catch their own clicks.
            const select = statusSelect.getBoundingClientRect();
            expect(statusSelect).toContainElement(
                document.elementFromPoint(select.left + select.width / 2, select.top + select.height / 2) as HTMLElement,
            );
        });

        it("ends the play area exactly at the lower edge of the timeline", () => {
            renderCard({ status: "watching", positionSeconds: 60 });
            const playButton = screen.getByRole("button", { name: "Play First video" });
            const track = screen.getByRole("progressbar", { name: "Watch progress" })
                .querySelector("[data-slot=progress-track]") as HTMLElement;
            const { bottom, left, width } = track.getBoundingClientRect();
            const x = left + width / 2;

            expect(playButton).toContainElement(document.elementFromPoint(x, bottom - 1) as HTMLElement);
            expect(playButton).not.toContainElement(document.elementFromPoint(x, bottom + 1) as HTMLElement);
        });

        it("keeps the edges around the controls row out of the play area", () => {
            renderCard({ status: "watching", positionSeconds: 60 });
            const playButton = screen.getByRole("button", { name: "Play First video" });
            const thumbnail = screen.getByTestId("link-card-thumbnail").getBoundingClientRect();
            const track = screen.getByRole("progressbar", { name: "Watch progress" })
                .querySelector("[data-slot=progress-track]") as HTMLElement;
            const belowTimeline = track.getBoundingClientRect().bottom + 1;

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

        it("doubles the timeline height upwards while the play area is hovered", async () => {
            renderCard({ status: "watching", positionSeconds: 60 });
            const track = screen.getByRole("progressbar", { name: "Watch progress" })
                .querySelector("[data-slot=progress-track]") as HTMLElement;
            const before = track.getBoundingClientRect();

            // The real browser mouse, because only it triggers the CSS :hover state.
            await browserUserEvent.hover(screen.getByRole("button", { name: "Play First video" }));
            // Wait for the transition to finish before measuring.
            await waitFor(() => expect(track.getBoundingClientRect().height).toBeCloseTo(before.height * 2, 0));
            expect(track.getBoundingClientRect().bottom).toBeCloseTo(before.bottom, 0);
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
