import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RatingBadge } from "./rating-badge";

describe("RatingBadge", () => {
    it("shows only the number without /10", () => {
        render(<RatingBadge kind="videos" rating={9} />);

        const badge = screen.getByLabelText("Video rating 9");
        expect(badge.textContent).toBe("9");
        expect(badge).toHaveAttribute("data-slot", "badge");
    });

    it("gives every level its own color, from green (10) to red (1)", () => {
        render(<RatingBadge kind="videos" rating={10} />);
        render(<RatingBadge kind="videos" rating={7} />);
        render(<RatingBadge kind="videos" rating={1} />);

        expect(screen.getByLabelText("Video rating 10")).toHaveClass("text-rating-10");
        expect(screen.getByLabelText("Video rating 7")).toHaveClass("text-rating-7");
        expect(screen.getByLabelText("Video rating 1")).toHaveClass("text-rating-1");
    });

    it("shows an album average with its decimals and the color of its level", () => {
        render(<RatingBadge kind="videos" rating={6.6} />);

        const badge = screen.getByLabelText("Video rating 6.6");
        expect(badge.textContent).toBe("6.6");
        expect(badge).toHaveClass("text-rating-6");
    });

    it("shows the icon of what is rated and names it for screen readers", () => {
        render(<RatingBadge kind="music" rating={7} />);
        render(<RatingBadge kind="highlights" rating={9} />);

        expect(screen.getByLabelText("Music rating 7").querySelector("svg")).toBeInTheDocument();
        expect(screen.getByLabelText("Highlight rating 9").querySelector("svg")).toBeInTheDocument();
    });

    it("shows a skip as a gray \"Skipped\" without a rating color", () => {
        render(<RatingBadge kind="videos" rating={null} skipped />);

        const badge = screen.getByText("Skipped");
        expect(badge).toHaveAttribute("data-slot", "badge");
        expect(badge).toHaveClass("text-muted-foreground");
    });

    it("shows a dash when there is no rating", () => {
        render(<RatingBadge kind="videos" rating={null} />);

        expect(screen.getByText("—")).toBeInTheDocument();
    });
});
