import { afterEach, describe, expect, it, vi } from "vitest"
import { createKeyword, fetchKeywords, renameKeyword } from "./keywords"

afterEach(() => {
    vi.unstubAllGlobals()
})

describe("keywords API", () => {
    it("loads keywords from the API", async () => {
        const keywords = [{ id: 1, name: "funny", videoCount: 3, highlightCount: 1 }]
        const fetchMock = vi.fn().mockResolvedValue(Response.json({ keywords }))
        vi.stubGlobal("fetch", fetchMock)

        await expect(fetchKeywords()).resolves.toEqual(keywords)
        expect(fetchMock).toHaveBeenCalledWith("/api/keywords")
    })

    it("shows the status code when loading fails without a message", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 500 })))

        await expect(fetchKeywords()).rejects.toThrow("Failed to load keywords (500)")
    })

    it("sends the name as JSON when creating a keyword", async () => {
        const createdKeyword = { id: 2, name: "cute", videoCount: 0, highlightCount: 0 }
        const fetchMock = vi.fn().mockResolvedValue(Response.json(createdKeyword))
        vi.stubGlobal("fetch", fetchMock)

        await expect(createKeyword("cute")).resolves.toEqual(createdKeyword)
        expect(fetchMock).toHaveBeenCalledWith("/api/keywords", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "cute" }),
        })
    })

    it("shows the API error when the keyword already exists", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
            Response.json({ error: "The keyword \"sad\" already exists." }, { status: 409 }),
        ))

        await expect(createKeyword("sad")).rejects.toThrow("The keyword \"sad\" already exists.")
    })

    it("shows the API error when the database is unavailable", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
            Response.json({ error: "The database is unavailable." }, { status: 503 }),
        ))

        await expect(createKeyword("cute")).rejects.toThrow("The database is unavailable.")
    })

    it("sends the new name to the keyword's URL when renaming", async () => {
        const fetchMock = vi.fn().mockResolvedValue(Response.json({ id: 4, name: "very funny" }))
        vi.stubGlobal("fetch", fetchMock)

        await expect(renameKeyword({ id: 4, name: "very funny" })).resolves.toBeUndefined()
        expect(fetchMock).toHaveBeenCalledWith("/api/keywords/4", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "very funny" }),
        })
    })

    it("shows the API error when the keyword to rename does not exist", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
            Response.json({ error: "Keyword not found." }, { status: 404 }),
        ))

        await expect(renameKeyword({ id: 99, name: "cute" })).rejects.toThrow("Keyword not found.")
    })

    it("shows the status code when renaming fails without a message", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 500 })))

        await expect(renameKeyword({ id: 4, name: "cute" })).rejects.toThrow("Failed to rename keyword (500)")
    })
})
