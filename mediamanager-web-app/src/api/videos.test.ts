import { describe, expect } from "vitest"
import { http } from "@/testing/msw/http"
import { test } from "@/testing/msw/test"
import { deleteVideoHighlight } from "./videos"

// What every API function shares (errors, duplicates, network failures) is tested in client.test.ts.
describe("deleteVideoHighlight", () => {
    test("treats a highlight that is already gone as deleted", async ({ worker }) => {
        worker.use(http.delete("/videos/{id}/highlights/{highlightId}", ({ response }) =>
            response(404).json({ error: "Highlight not found." })))

        await expect(deleteVideoHighlight({ videoId: 11, highlightId: 101 })).resolves.toBeUndefined()
    })

    test("still reports other failures", async ({ worker }) => {
        worker.use(http.delete("/videos/{id}/highlights/{highlightId}", ({ response }) =>
            response(503).json({ error: "The database is unavailable." })))

        await expect(deleteVideoHighlight({ videoId: 11, highlightId: 101 })).rejects.toThrow("The database is unavailable.")
    })
})
