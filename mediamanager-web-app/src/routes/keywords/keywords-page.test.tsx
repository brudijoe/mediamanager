import { screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { KeywordsPage } from "./keywords-page";

// Sorted by name, like the backend sends them.
const keywords = [
    { id: 1, name: "cool", groups: ["artists" as const], videoCount: 1, highlightCount: 0 },
    { id: 2, name: "dramatic", groups: ["artists" as const], videoCount: 3, highlightCount: 5 },
    { id: 3, name: "funny", groups: ["artists" as const], videoCount: 91, highlightCount: 7 },
];

function keywordNames(table: HTMLElement) {
    return [...table.querySelectorAll<HTMLElement>("tbody tr")]
        .map((row) => row.querySelector("td span")?.textContent);
}

/**
 * Notes every error that shows up, even for a moment: the dialog reloads the keywords
 * right after saving, while it is still open, so a message can flash before it closes.
 */
function recordAlerts() {
    const alerts: string[] = [];
    const observer = new MutationObserver(() => {
        for (const alert of document.querySelectorAll("[role=alert]")) {
            if (alert.textContent) alerts.push(alert.textContent);
        }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return { alerts, stop: () => observer.disconnect() };
}

describe("KeywordsPage", () => {
    test("lists the keywords with the most used first", async ({ worker }) => {
        worker.use(...createKeywordBackend(keywords).handlers);
        renderWithQueryClient(<MemoryRouter><KeywordsPage /></MemoryRouter>);

        const table = await screen.findByRole("table", { name: "Keywords" });
        // The breadcrumb names the page, so the heading is only for screen readers.
        expect(screen.getByRole("heading", { level: 1, name: "Keywords" })).toHaveClass("sr-only");
        expect(within(screen.getByRole("navigation", { name: "breadcrumb" })).getByText("Keywords")).toBeInTheDocument();
        const rows = [...table.querySelectorAll<HTMLElement>("tbody tr")];
        expect(rows.map((row) => row.querySelector("td")?.textContent)).toEqual([
            expect.stringContaining("funny"),
            expect.stringContaining("dramatic"),
            expect.stringContaining("cool"),
        ]);
        expect(within(rows[1]).getByText("3 videos")).toBeInTheDocument();
        expect(within(rows[1]).getByText("5 highlights")).toBeInTheDocument();
    });

    test("sorts the table by a column the user clicks", async ({ worker }) => {
        worker.use(...createKeywordBackend(keywords).handlers);
        const { user } = renderWithQueryClient(<MemoryRouter><KeywordsPage /></MemoryRouter>);
        const table = await screen.findByRole("table", { name: "Keywords" });
        // Small screens get their own copy of the count sort buttons; take the first one.
        async function clickSort(name: string) {
            await user.click(within(table).getAllByRole("button", { name })[0]);
        }

        expect(within(table).getByRole("columnheader", { name: /^Videos/ }))
            .toHaveAttribute("aria-sort", "descending");

        await clickSort("Sort by videos ascending");
        expect(keywordNames(table)).toEqual(["cool", "dramatic", "funny"]);
        expect(within(table).getByRole("columnheader", { name: /^Videos/ }))
            .toHaveAttribute("aria-sort", "ascending");

        await clickSort("Sort by keyword ascending");
        expect(keywordNames(table)).toEqual(["cool", "dramatic", "funny"]);
        await clickSort("Sort by keyword descending");
        expect(keywordNames(table)).toEqual(["funny", "dramatic", "cool"]);

        await clickSort("Sort by highlights descending");
        expect(keywordNames(table)).toEqual(["funny", "dramatic", "cool"]);
        expect(within(table).getByRole("columnheader", { name: /^Highlights/ }))
            .toHaveAttribute("aria-sort", "descending");
    });

    test("adds a keyword in a dialog that lists the existing ones", async ({ worker }) => {
        const backend = createKeywordBackend(keywords);
        worker.use(...backend.handlers);
        const { user } = renderWithQueryClient(<MemoryRouter><KeywordsPage /></MemoryRouter>);
        await screen.findByRole("table", { name: "Keywords" });

        await user.click(screen.getByRole("button", { name: "Add keyword" }));
        const dialog = await screen.findByRole("dialog", { name: "Add keyword" });
        const existing = within(dialog).getByRole("list", { name: "Existing keywords" });
        expect(within(existing).getAllByRole("listitem").map((item) => item.textContent))
            .toEqual(["funny", "dramatic", "cool"]);

        await user.type(within(dialog).getByLabelText("Keyword"), "bickering");
        // The app cannot guess where it belongs, so it asks.
        await user.click(within(dialog).getByRole("button", { name: "Add keyword" }));
        expect(within(dialog).getByRole("alert")).toHaveTextContent("Choose at least one.");
        await user.click(within(dialog).getByRole("button", { name: "Topics" }));
        expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
        const recorder = recordAlerts();
        await user.click(within(dialog).getByRole("button", { name: "Add keyword" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        // The reloaded list comes from the backend, so the keyword was saved.
        const table = screen.getByRole("table", { name: "Keywords" });
        await waitFor(() => expect(keywordNames(table)).toContain("bickering"));
        expect(backend.keywords.find((keyword) => keyword.name === "bickering")?.groups).toEqual(["topics"]);
        // The new keyword is in the reloaded list, but it is not "already there".
        recorder.stop();
        expect(recorder.alerts).toEqual([]);
    });

    test("does not save a keyword that already exists", async ({ worker }) => {
        worker.use(...createKeywordBackend(keywords).handlers);
        const { user } = renderWithQueryClient(<MemoryRouter><KeywordsPage /></MemoryRouter>);
        await screen.findByRole("table", { name: "Keywords" });

        await user.click(screen.getByRole("button", { name: "Add keyword" }));
        const dialog = await screen.findByRole("dialog", { name: "Add keyword" });
        await user.type(within(dialog).getByLabelText("Keyword"), " Funny ");

        expect(within(dialog).getByText('The keyword "funny" already exists.')).toBeInTheDocument();
        expect(within(dialog).getByRole("button", { name: "Add keyword" })).toBeDisabled();
    });

    test("renames a keyword in the Edit keyword dialog", async ({ worker }) => {
        worker.use(...createKeywordBackend(keywords).handlers);
        const { user } = renderWithQueryClient(<MemoryRouter><KeywordsPage /></MemoryRouter>);
        const table = await screen.findByRole("table", { name: "Keywords" });

        await user.click(within(table).getByRole("button", { name: "Edit dramatic" }));
        const dialog = await screen.findByRole("dialog", { name: "Edit keyword" });
        const input = within(dialog).getByLabelText("Keyword");
        expect(input).toHaveValue("dramatic");
        // Saving the unchanged name would do nothing, so it is not offered.
        expect(within(dialog).getByRole("button", { name: "Save keyword" })).toBeDisabled();

        await user.clear(input);
        await user.type(input, "drama");
        const recorder = recordAlerts();
        await user.click(within(dialog).getByRole("button", { name: "Save keyword" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        await waitFor(() => expect(keywordNames(table)).toContain("drama"));
        expect(keywordNames(table)).not.toContain("dramatic");
        recorder.stop();
        expect(recorder.alerts).toEqual([]);
    });

    test("changes where a keyword is offered", async ({ worker }) => {
        const backend = createKeywordBackend(keywords);
        worker.use(...backend.handlers);
        const { user } = renderWithQueryClient(<MemoryRouter><KeywordsPage /></MemoryRouter>);
        const table = await screen.findByRole("table", { name: "Keywords" });

        await user.click(within(table).getByRole("button", { name: "Edit funny" }));
        const dialog = await screen.findByRole("dialog", { name: "Edit keyword" });
        expect(within(dialog).getByRole("button", { name: "Artists" })).toBePressed();
        await user.click(within(dialog).getByRole("button", { name: "Entertainment highlights" }));
        await user.click(within(dialog).getByRole("button", { name: "Save keyword" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(backend.keywords.find((keyword) => keyword.name === "funny")?.groups).toEqual(["artists", "entertainment-highlights"]);
    });

    test("does not rename a keyword to one that already exists", async ({ worker }) => {
        worker.use(...createKeywordBackend(keywords).handlers);
        const { user } = renderWithQueryClient(<MemoryRouter><KeywordsPage /></MemoryRouter>);
        const table = await screen.findByRole("table", { name: "Keywords" });

        await user.click(within(table).getByRole("button", { name: "Edit dramatic" }));
        const dialog = await screen.findByRole("dialog", { name: "Edit keyword" });
        const input = within(dialog).getByLabelText("Keyword");
        await user.clear(input);
        await user.type(input, "funny");

        expect(within(dialog).getByText('The keyword "funny" already exists.')).toBeInTheDocument();
        expect(within(dialog).getByRole("button", { name: "Save keyword" })).toBeDisabled();
    });

    test("deletes an unused keyword after asking", async ({ worker }) => {
        const backend = createKeywordBackend([...keywords, { id: 4, name: "bickring", groups: ["artists" as const], videoCount: 0, highlightCount: 0 }]);
        worker.use(...backend.handlers);
        const { user } = renderWithQueryClient(<MemoryRouter><KeywordsPage /></MemoryRouter>);
        const table = await screen.findByRole("table", { name: "Keywords" });

        await user.click(within(table).getByRole("button", { name: "Delete bickring" }));
        const dialog = await screen.findByRole("dialog", { name: "Delete this keyword?" });
        await user.click(within(dialog).getByRole("button", { name: "Delete keyword" }));

        await waitFor(() => expect(keywordNames(table)).not.toContain("bickring"));
        expect(keywordNames(table)).toContain("cool");
    });

    test("offers delete only for keywords that no video or highlight uses", async ({ worker }) => {
        worker.use(...createKeywordBackend([
            ...keywords,
            { id: 4, name: "bickering", groups: ["artists" as const], videoCount: 0, highlightCount: 0 },
            { id: 5, name: "teasing", groups: ["artists" as const], videoCount: 0, highlightCount: 2 },
        ]).handlers);
        renderWithQueryClient(<MemoryRouter><KeywordsPage /></MemoryRouter>);
        const table = await screen.findByRole("table", { name: "Keywords" });

        expect(within(table).getByRole("button", { name: "Delete bickering" })).toBeInTheDocument();
        // "cool" is on one video, "teasing" only on highlights.
        expect(within(table).queryByRole("button", { name: "Delete cool" })).not.toBeInTheDocument();
        expect(within(table).queryByRole("button", { name: "Delete teasing" })).not.toBeInTheDocument();
    });
});
