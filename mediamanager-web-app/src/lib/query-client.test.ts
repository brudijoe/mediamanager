import { describe, expect, it } from "vitest"
import { ApiError } from "@/api/api-error"
import { shouldRetryQuery } from "./query-client"

describe("shouldRetryQuery", () => {
    it("retries a database outage once", () => {
        const error = new ApiError("The database is unavailable.", 503)

        expect(shouldRetryQuery(0, error)).toBe(true)
        expect(shouldRetryQuery(1, error)).toBe(false)
    })

    it("retries a network failure once", () => {
        const error = new TypeError("Failed to fetch")

        expect(shouldRetryQuery(0, error)).toBe(true)
        expect(shouldRetryQuery(1, error)).toBe(false)
    })

    it("does not retry client errors", () => {
        expect(shouldRetryQuery(0, new ApiError("Not found", 404))).toBe(false)
        expect(shouldRetryQuery(0, new ApiError("Bad request", 400))).toBe(false)
    })
})
