import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { makeArtist } from "@/testing/msw/artists";
import { ArtistCombobox } from "./artist-combobox";

const artists = [
    makeArtist({ id: 1, name: "tripleS" }),
    makeArtist({ id: 2, name: "IZ*ONE", status: "disbanded" }),
    makeArtist({ id: 3, name: "aespa" }),
];

function ArtistField({ initialValue = null, clearable = false }: { initialValue?: number | null; clearable?: boolean }) {
    const [value, setValue] = useState<number | null>(initialValue);
    return (
        <>
            <label htmlFor="artist">Artist</label>
            <ArtistCombobox id="artist" artists={artists} value={value} onValueChange={setValue} clearable={clearable} />
            <p data-testid="chosen">{value ?? "none"}</p>
        </>
    );
}

describe("ArtistCombobox", () => {
    it("lists disbanded artists in their own group after the active ones", async () => {
        const user = userEvent.setup();
        render(<ArtistField />);

        await user.click(screen.getByRole("combobox", { name: "Artist" }));

        const options = await screen.findAllByRole("option");
        expect(options.map((option) => option.textContent)).toEqual(["tripleS", "aespa", "IZ*ONE"]);
        expect(screen.getByRole("group", { name: "Disbanded" })).toContainElement(options[2]);
    });

    it("filters the artists while typing and picks one", async () => {
        const user = userEvent.setup();
        render(<ArtistField />);

        await user.type(screen.getByRole("combobox", { name: "Artist" }), "tri");

        const options = await screen.findAllByRole("option");
        expect(options.map((option) => option.textContent)).toEqual(["tripleS"]);
        await user.keyboard("{Enter}");
        expect(screen.getByTestId("chosen")).toHaveTextContent("1");
        expect(screen.getByRole("combobox", { name: "Artist" })).toHaveValue("tripleS");
    });

    it("says when no artist matches", async () => {
        const user = userEvent.setup();
        render(<ArtistField />);

        await user.type(screen.getByRole("combobox", { name: "Artist" }), "xyz");

        expect(await screen.findByText("No artist found")).toBeVisible();
    });

    it("shows the chosen artist and removes it again", async () => {
        const user = userEvent.setup();
        render(<ArtistField initialValue={3} clearable />);

        expect(screen.getByRole("combobox", { name: "Artist" })).toHaveValue("aespa");
        await user.click(screen.getByRole("button", { name: "Remove artist" }));

        expect(screen.getByTestId("chosen")).toHaveTextContent("none");
        expect(screen.getByRole("combobox", { name: "Artist" })).toHaveValue("");
    });
});
