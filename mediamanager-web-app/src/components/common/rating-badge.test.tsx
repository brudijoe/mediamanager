import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RatingBadge } from "./rating-badge";

describe("RatingBadge", () => {
    it("shows only the number without /10", () => {
        render(<RatingBadge rating={9} />);

        const badge = screen.getByLabelText("Rating 9");
        expect(badge.textContent).toBe("9");
        expect(badge).toHaveAttribute("data-slot", "badge");
    });

    it("highlights a 10 in green", () => {
        render(<RatingBadge rating={10} />);

        expect(screen.getByLabelText("Rating 10")).toHaveClass("text-success");
    });

    it("keeps a 7 neutral", () => {
        render(<RatingBadge rating={7} />);

        const badge = screen.getByLabelText("Rating 7");
        expect(badge).not.toHaveClass("text-success");
        expect(badge).toHaveAttribute("data-variant", "outline");
    });

    it("shows a dash when there is no rating", () => {
        render(<RatingBadge rating={null} />);

        expect(screen.getByText("—")).toBeInTheDocument();
    });
});
