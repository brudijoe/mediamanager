// Loads the real styles, so the field's height can be measured.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DescriptionTextarea } from "./description-textarea";

function measure(value: string) {
    const { unmount } = render(
        <DescriptionTextarea aria-label="Description" value={value} savedValue="" onValueChange={() => {}} />,
    );
    const textarea = screen.getByRole("textbox", { name: "Description" });
    const height = textarea.getBoundingClientRect().height;
    const lineHeight = parseFloat(getComputedStyle(textarea).lineHeight);
    unmount();
    return { height, lineHeight };
}

describe("DescriptionTextarea layout", () => {
    it("is only as high as its text, so one line leaves no empty line below it", () => {
        const oneLine = measure("Mochiz");
        const twoLines = measure("Mochiz\nbickering");

        // The second line adds exactly one line, so the first one has no room to spare.
        expect(twoLines.height - oneLine.height).toBeCloseTo(oneLine.lineHeight, 0);
        expect(measure("").height).toBe(oneLine.height);
    });
});
