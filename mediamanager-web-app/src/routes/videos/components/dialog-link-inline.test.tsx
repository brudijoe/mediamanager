import { screen, waitFor, within } from "@testing-library/react"
import { delay } from "msw"
import { describe, expect } from "vitest"
import { http } from "@/testing/msw/http"
import { createVideoBackend } from "@/testing/msw/videos"
import { test } from "@/testing/msw/test"
import { renderWithQueryClient } from "@/testing/render-with-query-client"
import { DialogLinkInline } from "./dialog-link-inline"

function submitButton() {
    return within(screen.getByRole("dialog")).getByRole("button", { name: /Add link|Adding…/ })
}

describe("DialogLinkInline", () => {
    test("saves only the trimmed URL, then clears and closes after success", async ({ worker }) => {
        const backend = createVideoBackend([])
        worker.use(...backend.handlers)
        const { user } = renderWithQueryClient(<DialogLinkInline />)

        await user.click(screen.getByRole("button", { name: "Add link" }))
        await user.type(screen.getByLabelText("YouTube URL"), "  https://youtube.com/watch?v=abc  ")
        await user.click(submitButton())

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
        expect(backend.videos.map((video) => video.url)).toEqual(["https://youtube.com/watch?v=abc"])

        await user.click(screen.getByRole("button", { name: "Add link" }))
        expect(screen.getByLabelText("YouTube URL")).toHaveValue("")
    })

    test("accepts no URL longer than the backend allows", async () => {
        const { user } = renderWithQueryClient(<DialogLinkInline />)

        await user.click(screen.getByRole("button", { name: "Add link" }))

        expect(screen.getByLabelText("YouTube URL")).toHaveAttribute("maxlength", "2048")
    })

    test("keeps Add link disabled while the URL is empty", async () => {
        const { user } = renderWithQueryClient(<DialogLinkInline />)

        await user.click(screen.getByRole("button", { name: "Add link" }))
        await user.type(screen.getByLabelText("YouTube URL"), "   ")

        expect(submitButton()).toBeDisabled()
    })

    test("disables submission while the link is being added", async ({ worker }) => {
        worker.use(http.post("/videos", () => delay("infinite")))
        const { user } = renderWithQueryClient(<DialogLinkInline />)

        await user.click(screen.getByRole("button", { name: "Add link" }))
        await user.type(screen.getByLabelText("YouTube URL"), "https://youtube.com/watch?v=abc")
        await user.click(submitButton())

        expect(await screen.findByRole("button", { name: "Adding…" })).toBeDisabled()
    })

    test("shows the error from the backend and stays open", async ({ worker }) => {
        worker.use(http.post("/videos", ({ response }) =>
            response(409).json({ error: "This video has already been added." })))
        const { user } = renderWithQueryClient(<DialogLinkInline />)

        await user.click(screen.getByRole("button", { name: "Add link" }))
        await user.type(screen.getByLabelText("YouTube URL"), "https://youtube.com/watch?v=abc")
        await user.click(submitButton())

        expect(await screen.findByRole("alert")).toHaveTextContent("This video has already been added.")
        expect(screen.getByRole("dialog")).toBeInTheDocument()
    })
})
