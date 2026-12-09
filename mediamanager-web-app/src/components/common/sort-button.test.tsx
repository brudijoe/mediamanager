import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SortButton } from "./sort-button";

describe("SortButton", () => {
    it("shows the current direction and says what a click does", async () => {
        const onClick = vi.fn();
        render(<SortButton label="Videos" direction="desc" nextDirection="asc" onClick={onClick} />);

        const button = screen.getByRole("button", { name: "Sort by videos ascending" });
        expect(button).toHaveTextContent("Videos");
        expect(button.querySelector("svg")).toHaveClass("lucide-arrow-down");

        await userEvent.click(button);
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("shows a neutral arrow while another column is sorted", () => {
        render(<SortButton label="Highlights" direction={null} nextDirection="desc" onClick={vi.fn()} />);

        const button = screen.getByRole("button", { name: "Sort by highlights descending" });
        expect(button.querySelector("svg")).toHaveClass("lucide-arrow-up-down");
    });
});
