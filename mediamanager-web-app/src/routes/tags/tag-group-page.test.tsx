import { screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect } from "vitest";
import type { KeywordDto } from "@/api/keywords";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { test } from "@/testing/msw/test";
import { createVideoBackend } from "@/testing/msw/videos";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { makeHighlight, testVideo } from "@/testing/video-fixtures";
import type { VideoDto } from "@/types/types";
import { TagGroupPage } from "./tag-group-page";
import { TagsPage } from "./tags-page";

// Sorted by name, like the backend sends them. Its counts are for the word, whatever kind it is used as.
const keywords = [
    { id: 1, name: "cool", groups: ["artists" as const], videoCount: 1, highlightCount: 0 },
    { id: 2, name: "dramatic", groups: ["artists" as const], videoCount: 3, highlightCount: 2 },
    { id: 3, name: "funny", groups: ["artists" as const], videoCount: 5, highlightCount: 4 },
];

let nextId = 1;

/** Videos with the keyword, the first of them with highlights that have it, too. */
function videosWith(keyword: string, videoCount: number, highlightCount: number, belonging: Partial<VideoDto> = {}): VideoDto[] {
    return Array.from({ length: videoCount }, (_, index) => {
        const highlights = Array.from({ length: index === 0 ? highlightCount : 0 }, () => makeHighlight({ id: nextId++, keywords: [keyword] }));
        return { ...testVideo, id: nextId++, keywords: [keyword], highlights, ...belonging };
    });
}

const videos = [...videosWith("cool", 1, 0), ...videosWith("dramatic", 3, 2), ...videosWith("funny", 5, 4)];

function renderPage(worker: SetupWorker, tags: KeywordDto[] = keywords, path = "/tags/keywords", shownVideos = videos) {
    const backend = createKeywordBackend(tags);
    worker.use(...backend.handlers, ...createVideoBackend(shownVideos).handlers);
    const view = renderWithQueryClient(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/tags" element={<TagsPage />} />
                <Route path="/tags/:group" element={<TagGroupPage />} />
            </Routes>
        </MemoryRouter>,
    );
    return { backend, user: view.user };
}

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

describe("TagGroupPage", () => {
    test("lists the keywords with the most used first", async ({ worker }) => {
        renderPage(worker);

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
        expect(within(rows[1]).getByText("2 highlights")).toBeInTheDocument();
    });

    test("shows the average rating of the seen videos with a keyword, from 3 rated ones", async ({ worker }) => {
        renderPage(worker, keywords, "/tags/keywords", [
            ...videosWith("funny", 3, 0, { status: "watched", rating: 9 }),
            // Not seen yet, so it does not count.
            ...videosWith("funny", 1, 0, { status: "to-watch", rating: 6 }),
            ...videosWith("dramatic", 2, 0, { status: "watched", rating: 9 }),
        ]);

        const table = await screen.findByRole("table", { name: "Keywords" });
        const [funny, dramatic] = [...table.querySelectorAll<HTMLElement>("tbody tr")];
        // Once in its column and once below the name, for small screens.
        expect(within(funny).getAllByLabelText("Video rating 9")).toHaveLength(2);
        expect(within(dramatic).queryByLabelText(/^Video rating/)).not.toBeInTheDocument();
    });

    test("sorts the table by a column the user clicks", async ({ worker }) => {
        const { user } = renderPage(worker);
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
        const { backend, user } = renderPage(worker);
        await screen.findByRole("table", { name: "Keywords" });

        await user.click(screen.getByRole("button", { name: "Add keyword" }));
        const dialog = await screen.findByRole("dialog", { name: "Add keyword" });
        const existing = within(dialog).getByRole("list", { name: "Existing keywords" });
        expect(within(existing).getAllByRole("listitem").map((item) => item.textContent))
            .toEqual(["funny", "dramatic", "cool"]);

        await user.type(within(dialog).getByLabelText("Keyword"), "bickering");
        const recorder = recordAlerts();
        await user.click(within(dialog).getByRole("button", { name: "Add keyword" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        // The reloaded list comes from the backend, so the keyword was saved.
        const table = screen.getByRole("table", { name: "Keywords" });
        await waitFor(() => expect(keywordNames(table)).toContain("bickering"));
        expect(backend.keywords.find((keyword) => keyword.name === "bickering")?.groups).toEqual(["artists"]);
        // The new keyword is in the reloaded list, but it is not "already there".
        recorder.stop();
        expect(recorder.alerts).toEqual([]);
    });

    test("does not save a keyword that already exists", async ({ worker }) => {
        const { user } = renderPage(worker);
        await screen.findByRole("table", { name: "Keywords" });

        await user.click(screen.getByRole("button", { name: "Add keyword" }));
        const dialog = await screen.findByRole("dialog", { name: "Add keyword" });
        await user.type(within(dialog).getByLabelText("Keyword"), " Funny ");

        expect(within(dialog).getByText('The keyword "funny" already exists.')).toBeInTheDocument();
        expect(within(dialog).getByRole("button", { name: "Add keyword" })).toBeDisabled();
    });

    test("renames a keyword in the Edit keyword dialog", async ({ worker }) => {
        const { user } = renderPage(worker);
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

    test("adds a word that is already a keyword as a moment, too", async ({ worker }) => {
        const { backend, user } = renderPage(worker, keywords, "/tags/moments");
        await screen.findByText("No moments yet");

        await user.click(screen.getByRole("button", { name: "Add moment" }));
        const dialog = await screen.findByRole("dialog", { name: "Add moment" });
        await user.type(within(dialog).getByLabelText("Moment"), "funny");
        expect(within(dialog).getByRole("note")).toHaveTextContent('"funny" is already under Keywords. It will be offered in both.');
        await user.click(within(dialog).getByRole("button", { name: "Add moment" }));

        // Its uses as a keyword do not count here.
        const table = await screen.findByRole("table", { name: "Moments" });
        expect(within(table).getByText("0 highlights")).toBeInTheDocument();
        expect(backend.keywords).toHaveLength(3);
        expect(backend.keywords[2]).toMatchObject({ name: "funny", groups: ["artists", "entertainment-highlights"] });
    });

    test("takes a word only out of the kind whose page is open", async ({ worker }) => {
        const funny = { ...keywords[2], groups: ["artists" as const, "entertainment-highlights" as const] };
        const { backend, user } = renderPage(worker, [funny], "/tags/moments");

        await user.click(await screen.findByRole("button", { name: "Delete funny" }));
        const dialog = await screen.findByRole("dialog", { name: "Delete this moment?" });
        expect(dialog).toHaveTextContent('"funny" is not used as a moment. It stays under Keywords.');
        await user.click(within(dialog).getByRole("button", { name: "Delete moment" }));

        expect(await screen.findByText("No moments yet")).toBeInTheDocument();
        expect(backend.keywords).toMatchObject([{ name: "funny", groups: ["artists"] }]);
    });

    test("says that renaming also changes the other kind", async ({ worker }) => {
        const funny = { ...keywords[2], groups: ["artists" as const, "entertainment-highlights" as const] };
        const { user } = renderPage(worker, [funny]);

        await user.click(await screen.findByRole("button", { name: "Edit funny" }));

        const dialog = await screen.findByRole("dialog", { name: "Edit keyword" });
        expect(within(dialog).getByRole("note")).toHaveTextContent('"funny" is also under Moments and is renamed there, too.');
    });

    test("shows only the count of videos for topics", async ({ worker }) => {
        const movies: KeywordDto = { id: 9, name: "movies", groups: ["topics"], videoCount: 0, highlightCount: 0 };
        renderPage(worker, [movies], "/tags/topics", videosWith("movies", 2, 0, { artistId: null, entertainmentChannelId: 3 }));

        const table = await screen.findByRole("table", { name: "Topics" });
        expect(within(table).getByText("2 videos")).toBeInTheDocument();
        expect(within(table).queryByText(/highlight/i)).not.toBeInTheDocument();
    });

    test("says when there is no such kind", async ({ worker }) => {
        renderPage(worker, keywords, "/tags/typo");

        expect(await screen.findByText("Tags not found")).toBeInTheDocument();
    });

    test("does not rename a keyword to one that already exists", async ({ worker }) => {
        const { user } = renderPage(worker);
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
        const { user } = renderPage(worker, [...keywords, { id: 4, name: "bickring", groups: ["artists" as const], videoCount: 0, highlightCount: 0 }]);
        const table = await screen.findByRole("table", { name: "Keywords" });

        await user.click(within(table).getByRole("button", { name: "Delete bickring" }));
        const dialog = await screen.findByRole("dialog", { name: "Delete this keyword?" });
        await user.click(within(dialog).getByRole("button", { name: "Delete keyword" }));

        await waitFor(() => expect(keywordNames(table)).not.toContain("bickring"));
        expect(keywordNames(table)).toContain("cool");
    });

    test("offers delete only for keywords that no video or highlight uses", async ({ worker }) => {
        const extra = ["bickering", "teasing"].map((name, index): KeywordDto => ({ id: index + 4, name, groups: ["artists"], videoCount: 0, highlightCount: 0 }));
        const onlyOnHighlight = videosWith("teasing", 1, 1).map((video) => ({ ...video, keywords: [] }));
        renderPage(worker, [...keywords, ...extra], "/tags/keywords", [...videos, ...onlyOnHighlight]);
        const table = await screen.findByRole("table", { name: "Keywords" });

        expect(within(table).getByRole("button", { name: "Delete bickering" })).toBeInTheDocument();
        // "cool" is on one video, "teasing" only on a highlight.
        expect(within(table).queryByRole("button", { name: "Delete cool" })).not.toBeInTheDocument();
        expect(within(table).queryByRole("button", { name: "Delete teasing" })).not.toBeInTheDocument();
    });
});

describe("TagsPage", () => {
    test("opens each kind from a card with its count", async ({ worker }) => {
        const movies: KeywordDto = { id: 9, name: "movies", groups: ["topics"], videoCount: 0, highlightCount: 0 };
        const { user } = renderPage(worker, [...keywords, movies], "/tags");

        const cards = within(screen.getByRole("list", { name: "Kinds of tags" }));
        expect(await cards.findByRole("link", { name: /Keywords.*3 keywords/ })).toBeInTheDocument();
        expect(cards.getByRole("link", { name: /Moments.*0 moments/ })).toBeInTheDocument();
        await user.click(cards.getByRole("link", { name: /Topics.*1 topic/ }));

        expect(await screen.findByRole("table", { name: "Topics" })).toBeInTheDocument();
        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "Tags" })).toHaveAttribute("href", "/tags");
    });
});
