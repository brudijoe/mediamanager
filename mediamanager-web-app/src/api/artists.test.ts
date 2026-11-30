import { afterEach, describe, expect, it, vi } from "vitest"
import { createArtist, deleteArtist, fetchArtists, updateArtist } from "./artists"

afterEach(() => {
    vi.unstubAllGlobals()
})

describe("artists API", () => {
    it("loads the artist list", async () => {
        const artists = [{
            id: 1,
            name: "tripleS",
            genre: "K-Pop",
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        }]
        const fetchMock = vi.fn().mockResolvedValue(Response.json({ artists }))
        vi.stubGlobal("fetch", fetchMock)

        await expect(fetchArtists()).resolves.toEqual(artists)
        expect(fetchMock).toHaveBeenCalledWith("/artists")
    })

    it("creates an artist with a genre", async () => {
        const input = { name: "tripleS", genre: "K-Pop" }
        const fetchMock = vi.fn().mockResolvedValue(Response.json({ id: 1, ...input }))
        vi.stubGlobal("fetch", fetchMock)

        await createArtist(input)

        expect(fetchMock).toHaveBeenCalledWith("/artists", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(input),
        })
    })

    it("updates an artist by id", async () => {
        const input = { id: 1, name: "tripleS", genre: "K-Pop" }
        const fetchMock = vi.fn().mockResolvedValue(Response.json(input))
        vi.stubGlobal("fetch", fetchMock)

        await updateArtist(input)

        expect(fetchMock).toHaveBeenCalledWith("/artists/1", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "tripleS", genre: "K-Pop" }),
        })
    })

    it("surfaces the error when deleting an artist used by a link", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
            Response.json({ error: "This artist is assigned to saved links and cannot be deleted." }, { status: 409 }),
        ))

        await expect(deleteArtist(1))
            .rejects.toThrow("This artist is assigned to saved links and cannot be deleted.")
    })
})
