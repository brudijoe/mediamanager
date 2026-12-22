import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SortButton } from "./sort-button";

// The current direction is the column's aria-sort, checked on the keywords page.
describe("SortButton", () => {
    it("says what a click does and sorts on click", async () => {
        const onClick = vi.fn();
        render(<SortButton label="Videos" direction="desc" nextDirection="asc" onClick={onClick} />);

        const button = screen.getByRole("button", { name: "Sort by videos ascending" });
        expect(button).toHaveTextContent("Videos");

        await userEvent.click(button);
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("offers descending first while another column is sorted", () => {
        render(<SortButton label="Highlights" direction={null} nextDirection="desc" onClick={vi.fn()} />);

        expect(screen.getByRole("button", { name: "Sort by highlights descending" })).toBeInTheDocument();
    });
});
