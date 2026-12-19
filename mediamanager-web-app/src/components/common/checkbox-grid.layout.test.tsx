// Loads the real styles, so the columns can be measured in the browser.
import "@/index.css";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CheckboxGrid } from "./checkbox-grid";

const members = ["SeoYeon", "HyeRin", "JiWoo", "ChaeYeon", "YooYeon", "SooMin", "NaKyoung", "YuBin", "Kaede", "DaHyun",
    "Kotone", "YeonJi", "Nien", "SoHyun", "Xinyu", "Mayu", "Lynn", "JooBin", "HaYeon", "ShiOn", "ChaeWon", "Sullin", "SeoAh", "JiYeon"];

function renderGrid(labels: string[], width: number) {
    render(
        <div style={{ width }}>
            <CheckboxGrid
                options={labels.map((label) => ({ value: label, label }))}
                selected={[]}
                onToggle={() => {}}
            />
        </div>,
    );
    return labels.map((label) => screen.getByText(label).getBoundingClientRect());
}

/** Where the text itself ends; the label element fills its whole column. */
function textRight(label: string): number {
    const range = document.createRange();
    range.selectNodeContents(screen.getByText(label));
    return range.getBoundingClientRect().right;
}

describe("CheckboxGrid", () => {
    it("fits more columns than before when the names are short, each name on one line", async () => {
        renderGrid(members, 1230);
        await waitFor(() => expect(screen.getByText("JiWoo").getBoundingClientRect().top)
            .toBe(screen.getByText("SeoYeon").getBoundingClientRect().top));
        const labels = members.map((label) => screen.getByText(label).getBoundingClientRect());

        const columns = new Set(labels.map((label) => Math.round(label.left)));
        expect(columns.size).toBeGreaterThan(6);
        const lineHeight = labels[0].height;
        for (const label of labels) {
            expect(label.height).toBe(lineHeight);
        }
    });

    it("leaves only the gap between the longest name and the next column", async () => {
        renderGrid(["NaKyoung", "Nien", "Mayu"], 1230);

        await waitFor(() => {
            const nextColumn = screen.getAllByRole("checkbox")[1].getBoundingClientRect().left;
            // 16px gap plus at most 2px of rounding.
            expect(nextColumn - textRight("NaKyoung")).toBeLessThanOrEqual(18);
        });
    });

    it("makes the columns as wide as the longest label", () => {
        const labels = renderGrid(["eating", "behind the scenes", "cute"], 1230);

        // The long label stays on one line and does not run into the next column.
        expect(labels[1].height).toBe(labels[0].height);
        expect(labels[1].right).toBeLessThan(labels[2].left);
    });

    it("keeps a long label in one column on a narrow overlay", () => {
        const labels = renderGrid(["a keyword that is longer than the whole overlay is wide"], 200);

        expect(labels[0].right).toBeLessThanOrEqual(200 + 1);
    });
});
