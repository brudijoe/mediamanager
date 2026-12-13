import { screen } from "@testing-library/react";
import { HttpResponse } from "msw";
import type { SetupWorker } from "msw/browser";
import { describe, expect, vi } from "vitest";
import { http } from "@/testing/msw/http";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { KeywordCheckboxes } from "./keyword-checkboxes";

function startKeywordBackend(worker: SetupWorker, names: string[]) {
    const keywords = names.map((name, index) => ({ id: index + 1, name, videoCount: 0, highlightCount: 0 }));
    worker.use(...createKeywordBackend(keywords).handlers);
}

describe("KeywordCheckboxes", () => {
    test("shows every keyword from the list and toggles them", async ({ worker }) => {
        startKeywordBackend(worker, ["cute", "funny"]);
        const onChange = vi.fn();
        const { user } = renderWithQueryClient(<KeywordCheckboxes idPrefix="test" selected={["funny"]} onChange={onChange} />);

        expect(await screen.findByRole("checkbox", { name: "funny" })).toBeChecked();
        await user.click(screen.getByRole("checkbox", { name: "cute" }));
        expect(onChange).toHaveBeenCalledWith(["funny", "cute"]);

        await user.click(screen.getByRole("checkbox", { name: "funny" }));
        expect(onChange).toHaveBeenCalledWith([]);
    });

    test("shows locked keywords checked and not editable", async ({ worker }) => {
        startKeywordBackend(worker, ["sad"]);
        renderWithQueryClient(<KeywordCheckboxes idPrefix="test" selected={[]} onChange={vi.fn()} lockedKeywords={["sad"]} />);

        const sad = await screen.findByRole("checkbox", { name: "sad" });
        expect(sad).toBeChecked();
        expect(sad).toHaveAttribute("aria-disabled", "true");
    });

    test("keeps a saved keyword visible that is missing from the list", async ({ worker }) => {
        startKeywordBackend(worker, ["cute"]);
        renderWithQueryClient(<KeywordCheckboxes idPrefix="test" selected={["old"]} onChange={vi.fn()} />);

        // Wait for the list, so "old" is not only shown because nothing has loaded yet.
        await screen.findByRole("checkbox", { name: "cute" });
        expect(screen.getByRole("checkbox", { name: "old" })).toBeChecked();
    });

    test("shows an error when the keywords cannot be loaded", async ({ worker }) => {
        worker.use(http.get("/keywords", () => new HttpResponse(null, { status: 500 })));
        renderWithQueryClient(<KeywordCheckboxes idPrefix="test" selected={[]} onChange={vi.fn()} />);

        expect(await screen.findByRole("alert")).toHaveTextContent("Keywords could not be loaded.");
    });
});
