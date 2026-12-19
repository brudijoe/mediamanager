import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { ToolbarSearch } from "./toolbar-search";

function Search() {
    const [value, setValue] = useState("");
    return <ToolbarSearch label="Search artists" value={value} onChange={setValue} />;
}

describe("ToolbarSearch", () => {
    it("offers its own clear button only while there is a search", async () => {
        const user = userEvent.setup();
        render(<Search />);
        const search = screen.getByRole("searchbox", { name: "Search artists" });

        expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();

        await user.type(search, "bickering");
        await user.click(screen.getByRole("button", { name: "Clear search" }));

        expect(search).toHaveValue("");
        // Back in the field for the next search.
        expect(search).toHaveFocus();
        expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();
    });
});
