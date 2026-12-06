import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CollapsibleBox } from "./collapsible-box";

function Example() {
    const [open, setOpen] = useState(false);
    return (
        <CollapsibleBox title="2026" meta="3 videos" label="2026 videos (3)" open={open} onOpenChange={setOpen}>
            <p>Year content</p>
        </CollapsibleBox>
    );
}

describe("CollapsibleBox", () => {
    it("shows title and meta and toggles its content", async () => {
        const user = userEvent.setup();
        render(<Example />);

        const toggle = screen.getByRole("button", { name: "2026 videos (3)" });
        expect(toggle).toHaveTextContent("2026");
        expect(toggle).toHaveTextContent("3 videos");
        expect(toggle).toHaveAttribute("aria-expanded", "false");
        expect(screen.queryByText("Year content")).not.toBeInTheDocument();

        await user.click(toggle);
        expect(toggle).toHaveAttribute("aria-expanded", "true");
        expect(screen.getByText("Year content")).toBeVisible();
    });
});
