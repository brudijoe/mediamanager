import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { ApiError } from "@/api/api-error"
import { QueryError } from "./query-error"

describe("QueryError", () => {
    it("explains that the database is offline", () => {
        render(
            <QueryError
                title="The videos could not be loaded."
                error={new ApiError("The database is unavailable.", 503)}
                onRetry={vi.fn()}
            />,
        )

        const alert = screen.getByRole("alert")
        expect(alert).toHaveTextContent("The videos could not be loaded.")
        expect(alert).toHaveTextContent("The database is offline.")
    })

    it("does not blame the connection for an error on the server", () => {
        render(
            <QueryError
                title="The videos could not be loaded."
                error={new ApiError("Something went wrong on the server.", 500)}
                onRetry={vi.fn()}
            />,
        )

        expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong on the server.")
    })

    it("shows a general hint for other errors", () => {
        render(
            <QueryError
                title="The videos could not be loaded."
                error={new TypeError("Failed to fetch")}
                onRetry={vi.fn()}
            />,
        )

        expect(screen.getByRole("alert")).toHaveTextContent("Check your connection and try again.")
    })

    it("tries again on click", async () => {
        const onRetry = vi.fn()
        render(<QueryError title="Failed" error={null} onRetry={onRetry} />)

        await userEvent.click(screen.getByRole("button", { name: "Try again" }))
        expect(onRetry).toHaveBeenCalledOnce()
    })
})
