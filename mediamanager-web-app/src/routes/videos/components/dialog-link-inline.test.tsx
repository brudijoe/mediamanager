import { screen, waitFor, within } from "@testing-library/react"
import { delay } from "msw"
import type { SetupWorker } from "msw/browser"
import { MemoryRouter, Route, Routes, useLocation } from "react-router"
import { describe, expect } from "vitest"
import { http } from "@/testing/msw/http"
import { createVideoBackend } from "@/testing/msw/videos"
import { test } from "@/testing/msw/test"
import { renderWithQueryClient } from "@/testing/render-with-query-client"
import { testVideo } from "@/testing/video-fixtures"
import type { VideoDto } from "@/types/types"
import { DialogLinkInline } from "./dialog-link-inline"

const CONTROL_URL = "https://www.youtube.com/watch?v=hOavoHSG7qc"

function CurrentPath() {
    return <p data-testid="current-path">{useLocation().pathname}</p>
}

/**
 * The dialog on the Videos page with the saved video's card behind it, like the real page:
 * "Show video" moves the focus to that card.
 */
function renderOnVideosPage(savedVideo: VideoDto) {
    return renderWithQueryClient(
        <MemoryRouter initialEntries={["/videos"]}>
            <CurrentPath />
            <Routes>
                <Route path="/videos" element={(
                    <>
                        <DialogLinkInline />
                        <div id={`video-${savedVideo.id}`} tabIndex={-1}>Card of {savedVideo.title}</div>
                    </>
                )} />
                <Route path="*" element={<p>Other page</p>} />
            </Routes>
        </MemoryRouter>,
    )
}

/** A backend without videos: the dialog loads them to find a link that is already saved. */
function startEmptyBackend(worker: SetupWorker) {
    worker.use(...createVideoBackend([]).handlers)
}

/** The saved videos, and a backend that answers like the real one for a duplicate link. */
function startBackendWithSavedVideo(worker: SetupWorker, savedVideo: VideoDto) {
    const backend = createVideoBackend([savedVideo])
    worker.use(...backend.handlers)
    worker.use(http.post("/videos", ({ response }) =>
        response(409).json({ error: "This video has already been added.", videoId: savedVideo.id })))
    return backend
}

async function addLink(user: ReturnType<typeof renderWithQueryClient>["user"], url: string) {
    await user.click(screen.getByRole("button", { name: "Add video" }))
    await user.type(screen.getByLabelText("YouTube URL"), url)
    await user.click(submitButton())
}

function submitButton() {
    return within(screen.getByRole("dialog")).getByRole("button", { name: /Add video|Adding…/ })
}

describe("DialogLinkInline", () => {
    test("saves only the trimmed URL, then clears and closes after success", async ({ worker }) => {
        const backend = createVideoBackend([])
        worker.use(...backend.handlers)
        const { user } = renderWithQueryClient(<DialogLinkInline />)

        await user.click(screen.getByRole("button", { name: "Add video" }))
        await user.type(screen.getByLabelText("YouTube URL"), "  https://youtube.com/watch?v=abc  ")
        await user.click(submitButton())

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
        expect(backend.videos.map((video) => video.url)).toEqual(["https://youtube.com/watch?v=abc"])

        await user.click(screen.getByRole("button", { name: "Add video" }))
        expect(screen.getByLabelText("YouTube URL")).toHaveValue("")
    })

    test("accepts no URL longer than the backend allows", async ({ worker }) => {
        startEmptyBackend(worker)
        const { user } = renderWithQueryClient(<DialogLinkInline />)

        await user.click(screen.getByRole("button", { name: "Add video" }))

        expect(screen.getByLabelText("YouTube URL")).toHaveAttribute("maxlength", "2048")
    })

    test("keeps Add video disabled while the URL is empty", async ({ worker }) => {
        startEmptyBackend(worker)
        const { user } = renderWithQueryClient(<DialogLinkInline />)

        await user.click(screen.getByRole("button", { name: "Add video" }))
        await user.type(screen.getByLabelText("YouTube URL"), "   ")

        expect(submitButton()).toBeDisabled()
    })

    test("disables submission while the link is being added", async ({ worker }) => {
        startEmptyBackend(worker)
        worker.use(http.post("/videos", () => delay("infinite")))
        const { user } = renderWithQueryClient(<DialogLinkInline />)

        await user.click(screen.getByRole("button", { name: "Add video" }))
        await user.type(screen.getByLabelText("YouTube URL"), "https://youtube.com/watch?v=abc")
        await user.click(submitButton())

        expect(await screen.findByRole("button", { name: "Adding…" })).toBeDisabled()
    })

    test("shows the error from the backend and stays open", async ({ worker }) => {
        startEmptyBackend(worker)
        worker.use(http.post("/videos", ({ response }) =>
            response(429).json({ error: "Too many requests to YouTube." })))
        const { user } = renderWithQueryClient(<DialogLinkInline />)

        await addLink(user, "https://youtube.com/watch?v=abc")

        expect(await screen.findByRole("alert")).toHaveTextContent("Too many requests to YouTube.")
        expect(screen.getByRole("dialog")).toBeInTheDocument()
    })

    test("leads to the page of a video that is already saved", async ({ worker }) => {
        startBackendWithSavedVideo(worker, { ...testVideo, id: 71, status: "watched" })
        const { user } = renderOnVideosPage({ ...testVideo, id: 71 })

        await addLink(user, CONTROL_URL)

        const dialog = screen.getByRole("dialog")
        const note = await within(dialog).findByRole("note")
        expect(note).toHaveTextContent("This video is already saved.")
        expect(note).toHaveTextContent("You have watched it.")
        // A note with a way out, not an error.
        expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument()

        await user.click(within(note).getByRole("link", { name: "Go to video" }))
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/videos/2026/71")
    })

    test("leads to a video of an Entertainment channel below its channel", async ({ worker }) => {
        const savedVideo = { ...testVideo, id: 71, artistId: null, artistName: null, members: [], entertainmentChannelId: 3, status: "archived" as const }
        startBackendWithSavedVideo(worker, savedVideo)
        const { user } = renderOnVideosPage(savedVideo)

        await addLink(user, CONTROL_URL)

        expect(await screen.findByRole("link", { name: "Go to video" })).toHaveAttribute("href", "/entertainment/3/videos/71")
    })

    test("shows the card of a saved video that has no page yet", async ({ worker }) => {
        const savedVideo = { ...testVideo, id: 71, artistId: null, artistName: null, status: "to-watch" as const }
        startBackendWithSavedVideo(worker, savedVideo)
        const { user } = renderOnVideosPage(savedVideo)

        await addLink(user, CONTROL_URL)
        const note = await within(screen.getByRole("dialog")).findByRole("note")
        expect(note).toHaveTextContent("It is in To-Watch.")
        await user.click(within(note).getByRole("button", { name: "Show video" }))

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
        expect(screen.getByText("Card of First video")).toHaveFocus()
    })

    test("puts an archived video without a page back into To-Watch", async ({ worker }) => {
        const savedVideo = { ...testVideo, id: 71, artistId: null, artistName: null, members: [], status: "archived" as const }
        const backend = startBackendWithSavedVideo(worker, savedVideo)
        const { user } = renderOnVideosPage(savedVideo)

        await addLink(user, CONTROL_URL)
        const note = await within(screen.getByRole("dialog")).findByRole("note")
        expect(note).toHaveTextContent("You have archived it.")
        await user.click(within(note).getByRole("button", { name: "Move to To-Watch" }))

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
        expect(backend.videos[0].status).toBe("to-watch")
        expect(screen.getByText("Card of First video")).toHaveFocus()
    })

    test("drops the note once the link changes", async ({ worker }) => {
        startBackendWithSavedVideo(worker, { ...testVideo, id: 71 })
        const { user } = renderOnVideosPage({ ...testVideo, id: 71 })

        await addLink(user, CONTROL_URL)
        await within(screen.getByRole("dialog")).findByRole("note")
        await user.type(screen.getByLabelText("YouTube URL"), "x")

        expect(within(screen.getByRole("dialog")).queryByRole("note")).not.toBeInTheDocument()
    })
})
