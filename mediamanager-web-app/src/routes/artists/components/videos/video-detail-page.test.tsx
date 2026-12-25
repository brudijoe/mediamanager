import { screen, waitFor, within } from "@testing-library/react";
import { delay } from "msw";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { describe, expect } from "vitest";
import { artistsHandler, makeArtist, makeMember } from "@/testing/msw/artists";
import { http } from "@/testing/msw/http";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { pickDate } from "@/testing/pick-date";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { testVideo } from "@/testing/video-fixtures";
import type { VideoDto } from "@/types/types";
import { ArtistDetailLayout } from "../artist/artist-detail-layout";
import { VideoDetailPage } from "./video-detail-page";

const tripleS = makeArtist({
    id: 1,
    members: [makeMember({ id: 1, artistId: 1, name: "SooMin" })],
});

const video: VideoDto = {
    ...testVideo,
    status: "watched",
    rating: 9,
    description: "Funny dance practice",
    title: "Dance Practice",
    publishedAt: "2026-03-12",
    keywords: ["funny"],
    highlights: [{
        id: 10,
        videoId: 1,
        description: "Funny Face",
        positionSeconds: 65,
        endSeconds: null,
        rating: null,
        keywords: [],
        members: [],
        imageFile: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
    }],
};

function CurrentPath() {
    return <p data-testid="current-path">{useLocation().pathname}</p>;
}

function renderVideoPage(path = "/artists/triples/videos/2026/1") {
    return renderWithQueryClient(
        <MemoryRouter initialEntries={[path]}>
            <CurrentPath />
            <Routes>
                <Route path="/artists/:artistSlug" element={<ArtistDetailLayout />}>
                    <Route index element={<p>Artist page</p>} />
                    <Route path="videos/:year" element={<p>Videos of the year</p>} />
                    <Route path="videos/:year/:videoId" element={<VideoDetailPage />} />
                </Route>
            </Routes>
        </MemoryRouter>,
    );
}

function startBackend(worker: SetupWorker, videos: VideoDto[] = [video]) {
    const backend = createVideoBackend(videos);
    worker.use(
        ...backend.handlers,
        // The edit dialog lists the keywords.
        ...createKeywordBackend([]).handlers,
        artistsHandler([tripleS, makeArtist({ id: 2, name: "ARTMS" })]),
    );
    return backend;
}

/** The value next to a label in the video's facts card, e.g. "Rating". The first one: the highlights below have the same labels. */
function detailValue(label: string) {
    return screen.getAllByText(label, { selector: "[data-slot=card] dt" })[0].nextElementSibling;
}

describe("VideoDetailPage", () => {
    test("shows the video with a breadcrumb back to the videos of its year", async ({ worker }) => {
        startBackend(worker);
        renderVideoPage();

        expect(await screen.findByRole("heading", { level: 1, name: "Funny dance practice" })).toBeInTheDocument();
        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "tripleS" })).toHaveAttribute("href", "/artists/triples");
        expect(within(breadcrumb).getByRole("link", { name: "Videos" })).toHaveAttribute("href", "/artists/triples/videos");
        expect(within(breadcrumb).getByRole("link", { name: "2026" })).toHaveAttribute("href", "/artists/triples/videos/2026");
        expect(within(breadcrumb).getByText("Funny dance practice")).toHaveAttribute("aria-current", "page");
        // The video page replaces the artist's header.
        expect(screen.queryByRole("button", { name: "Edit artist" })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Edit video" })).toBeInTheDocument();
    });

    test("shows description, rating, date, channel, title, members and keywords", async ({ worker }) => {
        startBackend(worker);
        renderVideoPage();

        await screen.findByRole("heading", { level: 1 });
        expect(detailValue("Description")).toHaveTextContent("Funny dance practice");
        expect(detailValue("Rating")).toHaveTextContent("9");
        expect(detailValue("Published")).toHaveTextContent("12.03.2026");
        expect(detailValue("Duration")).toHaveTextContent("26:33");
        expect(detailValue("Channel")).toHaveTextContent("Example Channel");
        expect(detailValue("Video title")).toHaveTextContent("Dance Practice");
        expect(within(detailValue("Members") as HTMLElement).getByText("SooMin")).toBeInTheDocument();
        expect(within(detailValue("Keywords") as HTMLElement).getByRole("link", { name: "funny" }))
            .toHaveAttribute("href", "/artists/triples/videos?q=funny");
    });

    test("counts another time after asking, deletes one and brings it back", async ({ worker }) => {
        const backend = startBackend(worker, [{ ...video, watchedAt: "2026-03-13T12:00:00.000Z" }]);
        const { user } = renderVideoPage();

        await user.click(await screen.findByRole("button", { name: "Rewatch video" }));
        expect(detailValue("Watched")).toHaveTextContent("13.03.2026");
        await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Add rewatch" }));
        await waitFor(() => expect(detailValue("Rewatched")).toHaveTextContent("1x last on"));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        const addedAt = backend.videos[0].rewatches[0].watchedAt;

        await user.click(screen.getByRole("button", { name: "Rewatch video" }));
        // Not the trash icon above it: Enter must not delete.
        await waitFor(() => expect(screen.getByRole("link", { name: "Rewatch video" })).toHaveFocus());
        await user.click(await screen.findByRole("button", { name: /^Delete rewatch/ }));
        // Deleted at once, without a second dialog on top; the row stays to undo it.
        await waitFor(() => expect(detailValue("Watched")).toHaveTextContent("13.03.2026"));
        expect(screen.getAllByRole("dialog")).toHaveLength(1);
        const undo = screen.getByRole("button", { name: "Undo delete" });
        expect(undo).toHaveFocus();

        await user.click(undo);
        await waitFor(() => expect(detailValue("Rewatched")).toHaveTextContent("1x last on"));
        // The same time as before, not a new one.
        expect(backend.videos[0].rewatches.map((rewatch) => rewatch.watchedAt)).toEqual([addedAt]);
        expect(await screen.findByRole("button", { name: /^Delete rewatch/ })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /^Undo/ })).not.toBeInTheDocument();
    });

    test("opens the video on YouTube from the start and counts it", async ({ worker }) => {
        const backend = startBackend(worker, [{ ...video, url: "https://www.youtube.com/watch?v=first&t=2283s" }]);
        const { user } = renderVideoPage();

        await user.click(await screen.findByRole("button", { name: "Rewatch video" }));
        const link = await screen.findByRole("link", { name: "Rewatch video" });
        expect(link).toHaveAttribute("href", "https://www.youtube.com/watch?v=first&t=0");
        expect(link).toHaveAttribute("target", "_blank");
        // Only the new tab is stopped; the click still reaches the dialog.
        window.addEventListener("click", (event) => event.preventDefault(), { once: true });
        await user.click(link);

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(backend.videos[0].rewatches).toHaveLength(1);
    });

    test("offers no rewatch for a video that is still open", async ({ worker }) => {
        startBackend(worker, [{ ...video, status: "watching" }]);
        renderVideoPage();

        expect(await screen.findByRole("button", { name: "Edit video" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Rewatch video" })).not.toBeInTheDocument();
    });

    test("plays the video on YouTube from the thumbnail after asking", async ({ worker }) => {
        startBackend(worker);
        const { user } = renderVideoPage();

        await user.click(await screen.findByRole("button", { name: "Play Dance Practice" }));
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByRole("link", { name: "Continue to YouTube" })).toHaveAttribute("href", video.url);
    });

    test("opens a highlight on YouTube at its start after asking, like the video", async ({ worker }) => {
        startBackend(worker);
        const { user } = renderVideoPage();

        await user.click(await screen.findByRole("button", { name: "Open Funny Face at 01:05 on YouTube" }));
        const dialog = await screen.findByRole("dialog");

        expect(within(dialog).getByRole("heading", { name: "Open this link on YouTube?" })).toBeInTheDocument();
        expect(within(dialog).queryByRole("group", { name: "Resume time" })).not.toBeInTheDocument();
        const link = within(dialog).getByRole("link", { name: "Continue to YouTube" });
        expect(new URL(link.getAttribute("href") ?? "").searchParams.get("t")).toBe("65");
    });

    test("offers the copy link on the thumbnail instead of a YouTube row", async ({ worker }) => {
        startBackend(worker);
        renderVideoPage();

        expect(await screen.findByRole("button", { name: "Copy link to Dance Practice" })).toBeInTheDocument();
        expect(screen.queryByText("YouTube", { selector: "dt" })).not.toBeInTheDocument();
    });

    test("lists the highlights with their actions", async ({ worker }) => {
        startBackend(worker);
        renderVideoPage();

        // Only the count: the backend's limit of 100 is never reached in practice.
        expect(await screen.findByRole("heading", { level: 2, name: "Highlights 1" })).toBeInTheDocument();
        const highlights = screen.getByRole("list", { name: "Highlights" });
        expect(within(highlights).getByText("Funny Face", { selector: "dd" })).toBeInTheDocument();
        expect(within(highlights).getByRole("button", { name: "Open Funny Face at 01:05 on YouTube" })).toBeInTheDocument();
        expect(within(highlights).getByRole("button", { name: "Edit highlight Funny Face" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Add highlight to Dance Practice" })).toBeInTheDocument();
    });

    test("shows a placeholder for a highlight without a picture of its scene, not the video's thumbnail", async ({ worker }) => {
        const [savedHighlight] = video.highlights ?? [];
        startBackend(worker, [{
            ...video,
            highlights: [
                { ...savedHighlight, id: 1, description: "Without frame", imageFile: null },
                { ...savedHighlight, id: 2, description: "With frame", positionSeconds: 90, imageFile: "highlights/frame.webp" },
            ],
        }]);
        renderVideoPage();

        const highlights = await screen.findByRole("list", { name: "Highlights" });
        const [withoutFrame, withFrame] = within(highlights).getAllByRole("listitem");
        expect(within(withoutFrame).getByRole("img", { name: "No picture of this scene yet" })).toBeInTheDocument();
        expect(within(withoutFrame).queryByRole("img", { name: /^Thumbnail for/ })).not.toBeInTheDocument();
        expect(within(withFrame).getByRole("img", { name: "Thumbnail for With frame" })).toHaveAttribute("src", "/api/images/highlights/frame.webp");
        expect(within(withFrame).queryByRole("img", { name: "No picture of this scene yet" })).not.toBeInTheDocument();
    });

    test("says that no picture is possible for a highlight of a protected video", async ({ worker }) => {
        const [savedHighlight] = video.highlights ?? [];
        startBackend(worker, [{ ...video, framesBlocked: true, highlights: [{ ...savedHighlight, imageFile: null }] }]);
        renderVideoPage();

        const highlights = await screen.findByRole("list", { name: "Highlights" });
        expect(within(highlights).getByRole("img", { name: "No picture possible: protected video" })).toBeInTheDocument();
        expect(within(highlights).queryByRole("img", { name: "No picture of this scene yet" })).not.toBeInTheDocument();
    });

    test("shows a highlight's rating on its card", async ({ worker }) => {
        const [savedHighlight] = video.highlights ?? [];
        startBackend(worker, [{ ...video, highlights: [{ ...savedHighlight, rating: 9 }] }]);
        renderVideoPage();

        const highlights = await screen.findByRole("list", { name: "Highlights" });
        expect(within(highlights).getByLabelText("Highlight rating 9")).toBeInTheDocument();
    });

    test("shows a scene without description by its members and keywords", async ({ worker }) => {
        const soomin = { id: 1, name: "SooMin", status: "active" as const, aliases: [], artistName: "tripleS" };
        const [savedHighlight] = video.highlights ?? [];
        startBackend(worker, [{
            ...video,
            members: [soomin],
            highlights: [{ ...savedHighlight, description: null, positionSeconds: 565, endSeconds: 590, rating: null, members: [soomin], keywords: ["funny"] }],
        }]);
        renderVideoPage();

        const highlights = await screen.findByRole("list", { name: "Highlights" });
        expect(within(highlights).getByRole("heading", { level: 3, name: "SooMin · funny" })).toBeInTheDocument();
        expect(within(highlights).getByRole("button", { name: "Open SooMin · funny at 09:25–09:50 on YouTube" })).toBeInTheDocument();
    });

    test("follows a new published year in the URL after saving", async ({ worker }) => {
        // Without a date the URL says "unknown", and the dialog asks for the date.
        const backend = startBackend(worker, [{ ...video, publishedAt: null }]);
        const { user } = renderVideoPage("/artists/triples/videos/unknown/1");

        await user.click(await screen.findByRole("button", { name: "Edit video" }));
        await pickDate(user, "Published on", "2025-12-24");
        await user.click(screen.getByRole("button", { name: "Save video" }));

        await waitFor(() => expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/videos/2025/1"));
        expect(backend.videos[0].publishedAt).toBe("2025-12-24");
        expect(await screen.findByText("24.12.2025")).toBeInTheDocument();
    });

    test("changes the status right away with the select on the thumbnail", async ({ worker }) => {
        const backend = startBackend(worker);
        const { user } = renderVideoPage();

        await user.click(await screen.findByRole("combobox", { name: "Change status" }));
        await user.click(await screen.findByRole("option", { name: "Watching" }));

        await waitFor(() => expect(screen.getByRole("combobox", { name: "Change status" })).toHaveTextContent("Watching"));
        expect(backend.videos[0].status).toBe("watching");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    test("asks for the details before marking a video as watched", async ({ worker }) => {
        const backend = startBackend(worker, [{ ...video, status: "watching" }]);
        const { user } = renderVideoPage();

        await user.click(await screen.findByRole("combobox", { name: "Change status" }));
        await user.click(await screen.findByRole("option", { name: "Watched" }));
        const dialog = await screen.findByRole("dialog", { name: "Complete watched video details" });
        // Nothing is saved before the details are confirmed.
        expect(backend.videos[0].status).toBe("watching");
        await user.click(within(dialog).getByRole("button", { name: "Save video" }));

        await waitFor(() => expect(backend.videos[0].status).toBe("watched"));
    });

    test("deletes the video with the trash icon and goes to the other videos of its year", async ({ worker }) => {
        const backend = startBackend(worker);
        const { user } = renderVideoPage();

        await user.click(await screen.findByRole("button", { name: "Delete video" }));
        // The first click only asks; the video is still there.
        const dialog = await screen.findByRole("dialog", { name: "Delete this video?" });
        expect(backend.videos).toHaveLength(1);
        await user.click(within(dialog).getByRole("button", { name: "Delete video" }));

        await waitFor(() => expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/videos/2026"));
        expect(backend.videos).toHaveLength(0);
    });

    test("shows an empty state and the add button when the video has no highlights", async ({ worker }) => {
        startBackend(worker, [{ ...video, highlights: [] }]);
        renderVideoPage();

        expect(await screen.findByRole("heading", { level: 2, name: "Highlights 0" })).toBeInTheDocument();
        expect(screen.getByText("No highlights yet")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Add highlight to Dance Practice" })).toBeInTheDocument();
    });

    test("saves a changed highlight and shows it", async ({ worker }) => {
        const backend = startBackend(worker);
        const { user } = renderVideoPage();

        await user.click(await screen.findByRole("button", { name: "Edit highlight Funny Face" }));
        const dialog = await screen.findByRole("dialog", { name: "Edit highlight" });
        const description = within(dialog).getByRole("textbox", { name: "Description" });
        await user.clear(description);
        await user.type(description, "Funniest Face");
        await user.click(within(dialog).getByRole("button", { name: "Save highlight" }));

        // The page behind the dialog is hidden from screen readers until it closes.
        const highlights = await screen.findByRole("list", { name: "Highlights" });
        expect(await within(highlights).findByText("Funniest Face", { selector: "dd" })).toBeInTheDocument();
        expect(backend.videos[0].highlights?.[0]).toMatchObject({ id: 10, description: "Funniest Face", positionSeconds: 65 });
    });

    test("deletes a highlight after asking", async ({ worker }) => {
        const backend = startBackend(worker);
        const { user } = renderVideoPage();

        await user.click(await screen.findByRole("button", { name: "Delete highlight Funny Face" }));
        const dialog = await screen.findByRole("dialog", { name: "Delete this highlight?" });
        await user.click(within(dialog).getByRole("button", { name: "Delete highlight" }));

        expect(await screen.findByText("No highlights yet")).toBeInTheDocument();
        expect(backend.videos[0].highlights).toHaveLength(0);
    });

    test("does not show a video of another artist", async ({ worker }) => {
        startBackend(worker, [{ ...video, artistId: 2, artistName: "ARTMS" }]);
        renderVideoPage();

        expect(await screen.findByText("Video not found")).toBeInTheDocument();
    });

    test("shows a loading state", async ({ worker }) => {
        worker.use(http.get("/videos", () => delay("infinite")), artistsHandler([tripleS]));
        renderVideoPage();

        expect(await screen.findByRole("status", { name: "Loading video" })).toBeInTheDocument();
    });
});
