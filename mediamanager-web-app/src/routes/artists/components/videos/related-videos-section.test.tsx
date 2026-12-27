import { screen, waitFor, within } from "@testing-library/react";
import { delay } from "msw";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { useVideos } from "@/hooks/useVideos";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { createVideoBackend } from "@/testing/msw/videos";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { testVideo } from "@/testing/video-fixtures";
import type { VideoDto } from "@/types/types";
import { RelatedVideos } from "./related-videos-section";

function makeVideo(id: number, title: string, overrides: Partial<VideoDto> = {}): VideoDto {
    return { ...testVideo, id, title, description: null, publishedAt: `2026-01-0${id}`, status: "watched", ...overrides };
}

const first = makeVideo(1, "Office Crisis EP1");
const second = makeVideo(2, "Office Crisis EP2");
const third = makeVideo(3, "Office Crisis EP3");
const elsewhere = makeVideo(4, "Cooking show", { channelId: "UCOther", artistName: "ARTMS", artistId: 2 });

/** Loads the videos like the page does, so the section shows what was saved. */
function Page({ videoId }: { videoId: number }) {
    const { data: videos = [] } = useVideos();
    const video = videos.find((item) => item.id === videoId);
    return video ? <RelatedVideos video={video} /> : null;
}

function renderSection(worker: SetupWorker, videos: VideoDto[], videoId = 2) {
    const backend = createVideoBackend(videos);
    worker.use(...backend.handlers);
    return { backend, ...renderWithQueryClient(<MemoryRouter><Page videoId={videoId} /></MemoryRouter>) };
}

describe("RelatedVideos", () => {
    test("links suggested videos and lists them oldest first, without the opened one", async ({ worker }) => {
        const { user } = renderSection(worker, [third, second, first, elsewhere]);

        await user.click(await screen.findByRole("button", { name: "Add related videos" }));
        await user.click(await screen.findByRole("checkbox", { name: /Office Crisis EP1/ }));
        await user.click(screen.getByRole("checkbox", { name: /Office Crisis EP3/ }));
        expect(screen.queryByRole("checkbox", { name: /Cooking show/ })).not.toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Save related videos" }));

        const rows = within(await screen.findByRole("list", { name: "Related videos" })).getAllByRole("listitem");
        expect(rows).toHaveLength(2);
        expect(within(rows[0]).getByRole("link", { name: /Office Crisis EP1/ })).toHaveAttribute("href", "/artists/triples/videos/2026/1");
        expect(within(rows[1]).getByRole("link", { name: /Office Crisis EP3/ })).toBeInTheDocument();
    });

    test("finds a video of another channel, which stays listed after the search", async ({ worker }) => {
        const { backend, user } = renderSection(worker, [first, second, elsewhere]);

        await user.click(await screen.findByRole("button", { name: "Add related videos" }));
        const search = await screen.findByRole("searchbox", { name: "Search saved videos" });
        await user.type(search, "nothing like this");
        expect(screen.getByText("No saved videos found.")).toBeInTheDocument();
        await user.clear(search);
        await user.type(search, "cooking");
        await user.click(screen.getByRole("checkbox", { name: /Cooking show/ }));
        await user.click(screen.getByRole("button", { name: "Clear search" }));

        expect(within(screen.getByRole("region", { name: "Chosen" })).getByRole("checkbox", { name: /Cooking show/ })).toBeChecked();
        await user.click(screen.getByRole("button", { name: "Save related videos" }));
        // Two artists in one list, so each row names its own.
        expect(await screen.findByRole("link", { name: /Cooking show.*ARTMS/ })).toBeInTheDocument();
        expect(backend.videos.find((video) => video.id === 4)?.groupVideoIds).toEqual([2, 4]);
    });

    test("says that a chosen video has others, which join the group", async ({ worker }) => {
        const { backend, user } = renderSection(worker, [
            { ...first, groupVideoIds: [1, 3] },
            second,
            { ...third, groupVideoIds: [1, 3] },
        ]);

        await user.click(await screen.findByRole("button", { name: "Add related videos" }));
        await user.click(await screen.findByRole("checkbox", { name: /Office Crisis EP1.*1 related video/ }));
        await user.click(screen.getByRole("button", { name: "Save related videos" }));
        const list = await screen.findByRole("list", { name: "Related videos" });
        expect(within(list).getAllByRole("link")).toHaveLength(2);
        expect(backend.videos[2].groupVideoIds).toEqual([1, 2, 3]);
    });

    test("releases a video, and forgets a change that was not saved", async ({ worker }) => {
        const { user } = renderSection(worker, [{ ...first, groupVideoIds: [1, 2] }, { ...second, groupVideoIds: [1, 2] }]);

        await user.click(await screen.findByRole("button", { name: "Edit related videos" }));
        await user.click(await screen.findByRole("checkbox", { name: /Office Crisis EP1/ }));
        await user.click(screen.getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

        await user.click(screen.getByRole("button", { name: "Edit related videos" }));
        const checkbox = await screen.findByRole("checkbox", { name: /Office Crisis EP1/ });
        expect(checkbox).toBeChecked();
        await user.click(checkbox);
        await user.click(screen.getByRole("button", { name: "Save related videos" }));

        expect(await screen.findByRole("button", { name: "Add related videos" })).toBeInTheDocument();
        expect(screen.queryByRole("list", { name: "Related videos" })).not.toBeInTheDocument();
    });

    test("keeps its list while saving, although the server already reports the change", async ({ worker }) => {
        const { container, queryClient, user } = renderSection(worker, [
            { ...first, groupVideoIds: [1, 2] },
            { ...second, groupVideoIds: [1, 2] },
            third,
            elsewhere,
        ]);
        let suggestedIds = [3];
        worker.use(
            http.get("/videos/{id}/related/suggestions", ({ response }) => response(200).json({ videoIds: suggestedIds })),
            http.put("/videos/{id}/related", async () => {
                await delay("infinite");
            }),
        );
        await user.click(await screen.findByRole("button", { name: "Edit related videos" }));
        await user.click(await screen.findByRole("checkbox", { name: /Office Crisis EP3/ }));
        await user.click(screen.getByRole("button", { name: "Save related videos" }));

        // Saved, but the answer is still on its way: the backend now suggests other videos.
        suggestedIds = [4];
        const groupVideoIds = [1, 2, 3];
        worker.use(http.get("/videos", ({ response }) => response(200).json({
            videos: [
                { ...first, groupVideoIds },
                { ...second, groupVideoIds },
                { ...third, groupVideoIds },
                elsewhere,
            ],
        })));
        // What useLiveUpdates does with the server's message.
        await queryClient.invalidateQueries();
        // The page behind the dialog already shows the new video.
        await within(container).findByText(/Office Crisis EP3/);

        const suggestions = within(screen.getByRole("region", { name: "Suggestions" }));
        expect(suggestions.getAllByRole("checkbox")).toHaveLength(1);
        expect(suggestions.getByRole("checkbox", { name: /Office Crisis EP3/ })).toBeChecked();
        expect(suggestions.queryByText(/related video/)).not.toBeInTheDocument();
    });

    test("shows when the suggestions could not be loaded, and still finds videos", async ({ worker }) => {
        const { user } = renderSection(worker, [first, second]);
        worker.use(http.get("/videos/{id}/related/suggestions", ({ response }) => response(404).json({ error: "Video not found." })));

        await user.click(await screen.findByRole("button", { name: "Add related videos" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("Video not found.");
        await user.type(screen.getByRole("searchbox", { name: "Search saved videos" }), "crisis EP1");
        expect(screen.getByRole("checkbox", { name: /Office Crisis EP1/ })).toBeInTheDocument();
    });

    test("keeps the dialog open with the error when saving fails", async ({ worker }) => {
        const { user } = renderSection(worker, [first, second]);
        worker.use(http.put("/videos/{id}/related", ({ response }) => response(404).json({ error: "Video not found." })));

        await user.click(await screen.findByRole("button", { name: "Add related videos" }));
        await user.click(await screen.findByRole("checkbox", { name: /Office Crisis EP1/ }));
        await user.click(screen.getByRole("button", { name: "Save related videos" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("Video not found.");
        expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
});
