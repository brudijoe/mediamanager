import { HttpResponse } from "msw"
import { describe, expect } from "vitest"
import { http } from "@/testing/msw/http"
import { test } from "@/testing/msw/test"
import { createKeyword, deleteKeyword, fetchKeywords, renameKeyword } from "./keywords"

describe("keywords API", () => {
    test("loads keywords from the API", async ({ worker }) => {
        const keywords = [{ id: 1, name: "funny", videoCount: 3, highlightCount: 1 }]
        worker.use(http.get("/keywords", ({ response }) => response(200).json({ keywords })))

        await expect(fetchKeywords()).resolves.toEqual(keywords)
    })

    test("shows the status code when loading fails without a message", async ({ worker }) => {
        worker.use(http.get("/keywords", () => new HttpResponse(null, { status: 500 })))

        await expect(fetchKeywords()).rejects.toThrow("Failed to load keywords (500)")
    })

    test("sends the name as JSON when creating a keyword", async ({ worker }) => {
        const createdKeyword = { id: 2, name: "cute", videoCount: 0, highlightCount: 0 }
        let sent: unknown
        worker.use(http.post("/keywords", async ({ request, response }) => {
            sent = await request.json()
            return response(201).json(createdKeyword)
        }))

        await expect(createKeyword("cute")).resolves.toEqual(createdKeyword)
        expect(sent).toEqual({ name: "cute" })
    })

    test("shows the API error when the keyword already exists", async ({ worker }) => {
        worker.use(http.post("/keywords", ({ response }) =>
            response(409).json({ error: "The keyword \"sad\" already exists." })))

        await expect(createKeyword("sad")).rejects.toThrow("The keyword \"sad\" already exists.")
    })

    test("shows the API error when the database is unavailable", async ({ worker }) => {
        worker.use(http.post("/keywords", ({ response }) =>
            response(503).json({ error: "The database is unavailable." })))

        await expect(createKeyword("cute")).rejects.toThrow("The database is unavailable.")
    })

    test("sends the new name to the keyword's URL when renaming", async ({ worker }) => {
        let sent: unknown
        worker.use(http.patch("/keywords/{id}", async ({ params, request, response }) => {
            sent = await request.json()
            return response(200).json({ id: Number(params.id), name: "very funny" })
        }))

        await expect(renameKeyword({ id: 4, name: "very funny" })).resolves.toBeUndefined()
        expect(sent).toEqual({ name: "very funny" })
    })

    test("shows the API error when the keyword to rename does not exist", async ({ worker }) => {
        worker.use(http.patch("/keywords/{id}", ({ response }) =>
            response(404).json({ error: "Keyword not found." })))

        await expect(renameKeyword({ id: 99, name: "cute" })).rejects.toThrow("Keyword not found.")
    })

    test("shows the status code when renaming fails without a message", async ({ worker }) => {
        worker.use(http.patch("/keywords/{id}", () => new HttpResponse(null, { status: 500 })))

        await expect(renameKeyword({ id: 4, name: "cute" })).rejects.toThrow("Failed to rename keyword (500)")
    })

    test("deletes the keyword at its URL", async ({ worker }) => {
        let deletedId: string | undefined
        worker.use(http.delete("/keywords/{id}", ({ params, response }) => {
            deletedId = params.id
            return response(204).empty()
        }))

        await expect(deleteKeyword(4)).resolves.toBeUndefined()
        expect(deletedId).toBe("4")
    })

    test("shows the API error when the keyword is still used", async ({ worker }) => {
        worker.use(http.delete("/keywords/{id}", ({ response }) =>
            response(409).json({ error: "The keyword \"funny\" is still used and cannot be deleted." })))

        await expect(deleteKeyword(1)).rejects.toThrow("The keyword \"funny\" is still used and cannot be deleted.")
    })
})
