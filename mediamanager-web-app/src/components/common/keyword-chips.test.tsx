import { screen } from "@testing-library/react";
import { HttpResponse } from "msw";
import type { SetupWorker } from "msw/browser";
import { describe, expect, vi } from "vitest";
import { http } from "@/testing/msw/http";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { KeywordChips } from "./keyword-chips";

function startKeywordBackend(worker: SetupWorker, names: string[]) {
    const keywords = names.map((name, index) => ({ id: index + 1, name, videoCount: 0, highlightCount: 0 }));
    worker.use(...createKeywordBackend(keywords).handlers);
}

describe("KeywordChips", () => {
    test("shows every keyword from the list and toggles them", async ({ worker }) => {
        startKeywordBackend(worker, ["cute", "funny"]);
        const onChange = vi.fn();
        const { user } = renderWithQueryClient(<KeywordChips selected={["funny"]} onChange={onChange} />);

        expect(await screen.findByRole("button", { name: "funny" })).toBePressed();
        await user.click(screen.getByRole("button", { name: "cute" }));
        expect(onChange).toHaveBeenCalledWith(["funny", "cute"]);

        await user.click(screen.getByRole("button", { name: "funny" }));
        expect(onChange).toHaveBeenCalledWith([]);
    });

    test("shows locked keywords as chosen and not editable", async ({ worker }) => {
        startKeywordBackend(worker, ["sad"]);
        renderWithQueryClient(<KeywordChips selected={[]} onChange={vi.fn()} lockedKeywords={["sad"]} />);

        const sad = await screen.findByRole("button", { name: "sad" });
        expect(sad).toBePressed();
        expect(sad).toBeDisabled();
    });

    test("keeps a saved keyword visible that is missing from the list", async ({ worker }) => {
        startKeywordBackend(worker, ["cute"]);
        renderWithQueryClient(<KeywordChips selected={["old"]} onChange={vi.fn()} />);

        // Wait for the list, so "old" is not only shown because nothing has loaded yet.
        await screen.findByRole("button", { name: "cute" });
        expect(screen.getByRole("button", { name: "old" })).toBePressed();
    });

    test("shows an error when the keywords cannot be loaded", async ({ worker }) => {
        worker.use(http.get("/keywords", () => new HttpResponse(null, { status: 500 })));
        renderWithQueryClient(<KeywordChips selected={[]} onChange={vi.fn()} />);

        expect(await screen.findByRole("alert")).toHaveTextContent("Keywords could not be loaded.");
    });
});
