import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { DialogLink } from "./dialog-link"

const mocks = vi.hoisted(() => ({
    useCreateLink: vi.fn(),
    useArtists: vi.fn(),
    mutate: vi.fn(),
}))

vi.mock("@/hooks/useLinks", () => ({
    useCreateLink: mocks.useCreateLink,
}))

vi.mock("@/hooks/useArtists", () => ({
    useArtists: mocks.useArtists,
}))

function configureMutation(state = {}) {
    mocks.useCreateLink.mockReturnValue({ mutate: mocks.mutate, ...state })
    mocks.useArtists.mockReturnValue({
        data: [{
            id: 4,
            name: "tripleS",
            genre: "K-Pop",
            members: [{ id: 8, name: "SooMin", aliases: ["Soomin"], artistId: 4 }],
        }],
        isPending: false,
    })
}

beforeEach(() => {
    configureMutation()
})

describe("DialogLink", () => {
    it("keeps the add-link action fixed and reachable across screen sizes", () => {
        render(<DialogLink />)

        expect(screen.getByRole("button", { name: "Add link" })).toHaveClass(
            "fixed",
            "inset-x-4",
            "bottom-[calc(1rem+env(safe-area-inset-bottom))]",
            "sm:bottom-6",
            "sm:left-1/2",
            "sm:right-auto",
            "sm:-translate-x-1/2",
        )
    })

    it("trims the URL, then clears and closes after success", async () => {
        const user = userEvent.setup()
        render(<DialogLink />)

        await user.click(screen.getByRole("button", { name: "Add link" }))
        await user.selectOptions(screen.getByLabelText("Main artist"), "4")
        await user.click(screen.getByLabelText("Crossover / collaboration"))
        await user.click(screen.getByLabelText("SooMin · tripleS"))
        await user.type(screen.getByLabelText("YouTube URL"), "  https://youtube.com/watch?v=abc  ")
        await user.click(screen.getByRole("button", { name: "Add link" }))

        expect(mocks.mutate).toHaveBeenCalledWith(
            {
                url: "https://youtube.com/watch?v=abc",
                artistId: 4,
                isCollaboration: true,
                memberIds: [8],
            },
            expect.objectContaining({ onSuccess: expect.any(Function) }),
        )

        const options = mocks.mutate.mock.calls[0][1] as { onSuccess: () => void }
        act(() => options.onSuccess())
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())

        await user.click(screen.getByRole("button", { name: "Add link" }))
        expect(screen.getByLabelText("YouTube URL")).toHaveValue("")
    })

    it("shows the create error and disables submission while pending", async () => {
        configureMutation({
            isError: true,
            error: new Error("Could not save this link"),
            isPending: true,
        })
        const user = userEvent.setup()
        render(<DialogLink />)

        await user.click(screen.getByRole("button", { name: "Add link" }))

        expect(screen.getByRole("alert")).toHaveTextContent("Could not save this link")
        expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled()
    })
})