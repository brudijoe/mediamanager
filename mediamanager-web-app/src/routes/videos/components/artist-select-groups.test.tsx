import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArtistSelectGroups, type ArtistSelectItem } from "./artist-select-groups";

const items: ArtistSelectItem[] = [
    { label: "Select an artist", value: null, disbanded: false },
    { label: "IZ*ONE", value: "2", disbanded: true },
    { label: "tripleS", value: "1", disbanded: false },
];

describe("ArtistSelectGroups", () => {
    it("lists disbanded artists in their own group after the active ones", async () => {
        const user = userEvent.setup();
        render(
            <Select items={items} value={null}>
                <SelectTrigger aria-label="Artist">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    <ArtistSelectGroups items={items} />
                </SelectContent>
            </Select>,
        );

        await user.click(screen.getByRole("combobox", { name: "Artist" }));

        const options = await screen.findAllByRole("option");
        expect(options.map((option) => option.textContent)).toEqual([
            "Select an artist",
            "tripleS",
            "IZ*ONE",
        ]);
        expect(screen.getByRole("group", { name: "Disbanded" })).toContainElement(options[2]);
    });
});
