import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { DialogLinkInline } from "./dialog-link-inline"

const mocks = vi.hoisted(() => ({
    useCreateLink: vi.fn(),
    mutate: vi.fn(),
}))

vi.mock("@/hooks/useLinks", () => ({
    useCreateLink: mocks.useCreateLink,
}))

function configureMutation(state = {}) {
    mocks.useCreateLink.mockReturnValue({ mutate: mocks.mutate, ...state })
}

beforeEach(() => {
    mocks.mutate.mockReset()
    configureMutation()
})

describe("DialogLinkInline", () => {
    it("saves only the trimmed URL, then clears and closes after success", async () => {
        const user = userEvent.setup()
        render(<DialogLinkInline />)

        await user.click(screen.getByRole("button", { name: "Add link" }))
        await user.type(screen.getByLabelText("YouTube URL"), "  https://youtube.com/watch?v=abc  ")
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add link" }))

        expect(mocks.mutate).toHaveBeenCalledWith(
            { url: "https://youtube.com/watch?v=abc" },
            expect.objectContaining({ onSuccess: expect.any(Function) }),
        )

        const options = mocks.mutate.mock.calls[0][1] as { onSuccess: () => void }
        act(() => options.onSuccess())
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())

        await user.click(screen.getByRole("button", { name: "Add link" }))
        expect(screen.getByLabelText("YouTube URL")).toHaveValue("")
    })

    it("accepts no URL longer than the backend allows", async () => {
        const user = userEvent.setup()
        render(<DialogLinkInline />)

        await user.click(screen.getByRole("button", { name: "Add link" }))

        expect(screen.getByLabelText("YouTube URL")).toHaveAttribute("maxlength", "2048")
    })

    it("keeps Add link disabled while the URL is empty", async () => {
        const user = userEvent.setup()
        render(<DialogLinkInline />)

        await user.click(screen.getByRole("button", { name: "Add link" }))
        await user.type(screen.getByLabelText("YouTube URL"), "   ")

        expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Add link" })).toBeDisabled()
    })

    it("shows the create error and disables submission while pending", async () => {
        configureMutation({
            isError: true,
            error: new Error("Could not save this link"),
            isPending: true,
        })
        const user = userEvent.setup()
        render(<DialogLinkInline />)

        await user.click(screen.getByRole("button", { name: "Add link" }))

        expect(screen.getByRole("alert")).toHaveTextContent("Could not save this link")
        expect(screen.getByRole("button", { name: "Adding…" })).toBeDisabled()
    })
})
