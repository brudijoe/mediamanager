import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RewatchBadge } from "./rewatch-badge";

describe("RewatchBadge", () => {
    it.each([
        [1, "Rewatched once", "text-medal-bronze"],
        [2, "Rewatched 2 times", "text-medal-silver"],
        [3, "Rewatched 3 times", "text-medal-gold"],
        [12, "Rewatched 12 times", "text-medal-gold"],
    ])("shows %ix in its medal color", (count, label, color) => {
        render(<RewatchBadge count={count} />);
        expect(screen.getByLabelText(label)).toHaveTextContent(`${count}x`);
        expect(screen.getByLabelText(label)).toHaveClass(color);
    });

    it("shows nothing without a rewatch", () => {
        const { container } = render(<RewatchBadge count={0} />);
        expect(container).toBeEmptyDOMElement();
    });
});
