import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KeywordsPage } from "./keywords-page";

// Sorted by name, like the backend sends them.
const keywords = [
    { id: 1, name: "cool", videoCount: 1, highlightCount: 0 },
    { id: 2, name: "dramatic", videoCount: 3, highlightCount: 5 },
    { id: 3, name: "funny", videoCount: 91, highlightCount: 7 },
];

let fetchMock: ReturnType<typeof vi.fn>;

function renderPage() {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
        <QueryClientProvider client={queryClient}>
            <KeywordsPage />
        </QueryClientProvider>,
    );
    return userEvent.setup();
}

beforeEach(() => {
    fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method === "POST") {
            return Response.json({ id: 9, name: "bickering", videoCount: 0, highlightCount: 0 }, { status: 201 });
        }
        if (init?.method === "PATCH") {
            return Response.json({ id: 2, name: "drama" });
        }
        return Response.json({ keywords });
    });
    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

function requestsWith(method: string) {
    return fetchMock.mock.calls.filter(([, init]) => init?.method === method);
}

describe("KeywordsPage", () => {
    it("lists the keywords with the most used first", async () => {
        renderPage();

        expect(screen.getByRole("heading", { level: 1, name: "Keywords" })).toBeInTheDocument();
        const table = await screen.findByRole("table", { name: "Keywords" });
        const rows = within(table).getAllByRole("row").slice(1);
        expect(rows.map((row) => row.querySelector("td")?.textContent)).toEqual([
            expect.stringContaining("funny"),
            expect.stringContaining("dramatic"),
            expect.stringContaining("cool"),
        ]);
        expect(within(rows[1]).getByText("3 videos · 5 highlights")).toBeInTheDocument();
    });


    it("sorts the table by a column the user clicks", async () => {
        const user = renderPage();
        const table = await screen.findByRole("table", { name: "Keywords" });
        function keywordOrder() {
            return within(table).getAllByRole("row").slice(1)
                .map((row) => row.querySelector("td span")?.textContent);
        }
        // Small screens get their own copy of the count sort buttons; take the first one.
        async function clickSort(name: string) {
            await user.click(within(table).getAllByRole("button", { name })[0]);
        }

        expect(within(table).getByRole("columnheader", { name: /^Videos/ }))
            .toHaveAttribute("aria-sort", "descending");

        await clickSort("Sort by videos ascending");
        expect(keywordOrder()).toEqual(["cool", "dramatic", "funny"]);
        expect(within(table).getByRole("columnheader", { name: /^Videos/ }))
            .toHaveAttribute("aria-sort", "ascending");

        await clickSort("Sort by keyword ascending");
        expect(keywordOrder()).toEqual(["cool", "dramatic", "funny"]);
        await clickSort("Sort by keyword descending");
        expect(keywordOrder()).toEqual(["funny", "dramatic", "cool"]);

        await clickSort("Sort by highlights descending");
        expect(keywordOrder()).toEqual(["funny", "dramatic", "cool"]);
        expect(within(table).getByRole("columnheader", { name: /^Highlights/ }))
            .toHaveAttribute("aria-sort", "descending");
    });

    it("adds a keyword in a dialog that lists the existing ones", async () => {
        const user = renderPage();
        await screen.findByRole("table", { name: "Keywords" });

        await user.click(screen.getByRole("button", { name: "Add keyword" }));
        const dialog = await screen.findByRole("dialog", { name: "Add keyword" });
        const existing = within(dialog).getByRole("list", { name: "Existing keywords" });
        expect(within(existing).getAllByRole("listitem").map((item) => item.textContent))
            .toEqual(["funny", "dramatic", "cool"]);

        await user.type(within(dialog).getByLabelText("Keyword"), "bickering");
        await user.click(within(dialog).getByRole("button", { name: "Add keyword" }));

        await waitFor(() => expect(requestsWith("POST")).toHaveLength(1));
        expect(requestsWith("POST")[0][1]?.body).toBe(JSON.stringify({ name: "bickering" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("does not save a keyword that already exists", async () => {
        const user = renderPage();
        await screen.findByRole("table", { name: "Keywords" });

        await user.click(screen.getByRole("button", { name: "Add keyword" }));
        const dialog = await screen.findByRole("dialog", { name: "Add keyword" });
        await user.type(within(dialog).getByLabelText("Keyword"), " Funny ");

        expect(within(dialog).getByText('The keyword "funny" already exists.')).toBeInTheDocument();
        expect(within(dialog).getByRole("button", { name: "Add keyword" })).toBeDisabled();
    });

    it("renames a keyword in the Edit keyword dialog", async () => {
        const user = renderPage();
        const table = await screen.findByRole("table", { name: "Keywords" });

        await user.click(within(table).getByRole("button", { name: "Edit dramatic" }));
        const dialog = await screen.findByRole("dialog", { name: "Edit keyword" });
        const input = within(dialog).getByLabelText("Keyword");
        expect(input).toHaveValue("dramatic");
        // Saving the unchanged name would do nothing, so it is not offered.
        expect(within(dialog).getByRole("button", { name: "Rename keyword" })).toBeDisabled();

        await user.clear(input);
        await user.type(input, "drama");
        await user.click(within(dialog).getByRole("button", { name: "Rename keyword" }));

        await waitFor(() => expect(requestsWith("PATCH")).toHaveLength(1));
        expect(requestsWith("PATCH")[0][0]).toBe("/api/keywords/2");
        expect(requestsWith("PATCH")[0][1]?.body).toBe(JSON.stringify({ name: "drama" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("does not rename a keyword to one that already exists", async () => {
        const user = renderPage();
        const table = await screen.findByRole("table", { name: "Keywords" });

        await user.click(within(table).getByRole("button", { name: "Edit dramatic" }));
        const dialog = await screen.findByRole("dialog", { name: "Edit keyword" });
        const input = within(dialog).getByLabelText("Keyword");
        await user.clear(input);
        await user.type(input, "funny");

        expect(within(dialog).getByText('The keyword "funny" already exists.')).toBeInTheDocument();
        expect(within(dialog).getByRole("button", { name: "Rename keyword" })).toBeDisabled();
    });

    it("offers no way to delete keywords", async () => {
        renderPage();
        const table = await screen.findByRole("table", { name: "Keywords" });

        expect(within(table).queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
    });
});
