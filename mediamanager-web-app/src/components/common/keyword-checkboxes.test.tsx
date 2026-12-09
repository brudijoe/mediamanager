import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { KeywordCheckboxes } from "./keyword-checkboxes";

const mocks = vi.hoisted(() => ({ useKeywords: vi.fn() }));
vi.mock("@/hooks/useKeywords", () => ({ useKeywords: mocks.useKeywords }));

function keywordList(names: string[]) {
    return names.map((name, index) => ({ id: index + 1, name, videoCount: 0, highlightCount: 0 }));
}

describe("KeywordCheckboxes", () => {
    it("shows every keyword from the list and toggles them", async () => {
        mocks.useKeywords.mockReturnValue({ data: keywordList(["cute", "funny"]), isPending: false, isError: false });
        const onChange = vi.fn();
        const user = userEvent.setup();
        render(<KeywordCheckboxes idPrefix="test" selected={["funny"]} onChange={onChange} />);

        expect(screen.getByRole("checkbox", { name: "funny" })).toBeChecked();
        await user.click(screen.getByRole("checkbox", { name: "cute" }));
        expect(onChange).toHaveBeenCalledWith(["funny", "cute"]);

        await user.click(screen.getByRole("checkbox", { name: "funny" }));
        expect(onChange).toHaveBeenCalledWith([]);
    });

    it("shows locked keywords checked and not editable", () => {
        mocks.useKeywords.mockReturnValue({ data: keywordList(["sad"]), isPending: false, isError: false });
        render(<KeywordCheckboxes idPrefix="test" selected={[]} onChange={vi.fn()} lockedKeywords={["sad"]} />);

        const sad = screen.getByRole("checkbox", { name: "sad" });
        expect(sad).toBeChecked();
        expect(sad).toHaveAttribute("aria-disabled", "true");
    });

    it("keeps a saved keyword visible that is missing from the list", () => {
        mocks.useKeywords.mockReturnValue({ data: keywordList(["cute"]), isPending: false, isError: false });
        render(<KeywordCheckboxes idPrefix="test" selected={["old"]} onChange={vi.fn()} />);

        expect(screen.getByRole("checkbox", { name: "old" })).toBeChecked();
    });

    it("shows an error when the keywords cannot be loaded", () => {
        mocks.useKeywords.mockReturnValue({ data: undefined, isPending: false, isError: true });
        render(<KeywordCheckboxes idPrefix="test" selected={[]} onChange={vi.fn()} />);

        expect(screen.getByRole("alert")).toHaveTextContent("Keywords could not be loaded.");
    });
});
