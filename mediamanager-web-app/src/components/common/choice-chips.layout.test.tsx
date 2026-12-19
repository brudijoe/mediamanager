// Loads the real styles, so the chips can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { ChoiceChips } from "./choice-chips";

const members = ["SeoYeon", "HyeRin", "JiWoo", "ChaeYeon", "YooYeon", "SooMin", "NaKyoung", "YuBin", "Kaede", "DaHyun",
    "Kotone", "YeonJi", "Nien", "SoHyun", "Xinyu", "Mayu", "Lynn", "JooBin", "HaYeon", "ShiOn", "ChaeWon", "Sullin", "SeoAh", "JiYeon"];

function Chips({ labels }: { labels: string[] }) {
    const [selected, setSelected] = useState<string[]>([]);
    return (
        <ChoiceChips
            kind="member"
            options={labels.map((label) => ({ value: label, label }))}
            selected={selected}
            onToggle={(value) => setSelected((current) => current.includes(value)
                ? current.filter((item) => item !== value)
                : [...current, value])}
        />
    );
}

function renderChips(labels: string[], width: number) {
    render(<div data-testid="room" style={{ width }}><Chips labels={labels} /></div>);
    return screen.getByTestId("room").getBoundingClientRect();
}

describe("ChoiceChips", () => {
    it("fits all 24 members of tripleS in a few rows of the extension's overlay", () => {
        renderChips(members, 744);

        const rows = new Set(members.map((name) => Math.round(screen.getByRole("button", { name }).getBoundingClientRect().top)));
        expect(rows.size).toBeLessThanOrEqual(4);
    });

    it("keeps its width when chosen, so the others do not move", async () => {
        const user = userEvent.setup();
        renderChips(members, 432);
        // The web font changes the widths once it has loaded.
        await document.fonts.ready;
        const chip = screen.getByRole("button", { name: "NaKyoung" });
        const before = chip.getBoundingClientRect();

        await user.click(chip);

        expect(chip).toBePressed();
        const after = chip.getBoundingClientRect();
        expect(after.width).toBe(before.width);
        expect(after.left).toBe(before.left);
    });

    it("keeps a long name inside the smallest phone", () => {
        const room = renderChips(["a keyword that is much longer than the room of a phone at 320 pixels"], 300);

        const chip = screen.getByRole("button").getBoundingClientRect();
        expect(chip.right).toBeLessThanOrEqual(room.right);
    });
});
