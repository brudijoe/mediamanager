import { afterEach, describe, expect, it, vi } from "vitest"
import {
    createArtist,
    createYouTubeChannel,
    deleteArtist,
    deleteYouTubeChannel,
    fetchArtists,
    updateArtist,
    updateYouTubeChannel,
} from "./artists"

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
        expect(fetchMock).toHaveBeenCalledWith("/api/artists")
    })

    it("creates an artist with a genre", async () => {
        const input = { name: "tripleS", genre: "K-Pop" }
        const fetchMock = vi.fn().mockResolvedValue(Response.json({ id: 1, ...input }))
        vi.stubGlobal("fetch", fetchMock)

        await createArtist(input)

        expect(fetchMock).toHaveBeenCalledWith("/api/artists", {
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

        expect(fetchMock).toHaveBeenCalledWith("/api/artists/1", {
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

    it("creates, updates, and deletes artist YouTube channels", async () => {
        const channel = {
            id: 8,
            artistId: 1,
            name: "PandanimRS",
            url: "https://www.youtube.com/@PandanimRS/videos",
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        }
        const fetchMock = vi.fn()
            .mockResolvedValueOnce(Response.json(channel))
            .mockResolvedValueOnce(Response.json(channel))
            .mockResolvedValueOnce(new Response(null, { status: 204 }))
        vi.stubGlobal("fetch", fetchMock)

        await createYouTubeChannel({ artistId: 1, url: channel.url })
        await updateYouTubeChannel({ id: channel.id, url: channel.url })
        await deleteYouTubeChannel(channel.id)

        expect(fetchMock).toHaveBeenNthCalledWith(1, "/api/artists/1/youtube-channels", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: channel.url }),
        })
        expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/artists/youtube-channels/8", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: channel.url }),
        })
        expect(fetchMock).toHaveBeenNthCalledWith(3, "/api/artists/youtube-channels/8", { method: "DELETE" })
    })

    it("surfaces the backend error when adding a channel returns 502", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
            Response.json({ error: "Could not retrieve the YouTube channel name." }, { status: 502 }),
        ))

        await expect(createYouTubeChannel({ artistId: 1, url: "https://www.youtube.com/@example" }))
            .rejects.toThrow("Could not retrieve the YouTube channel name.")
    })

    it("uses a status-based error when deleting a channel gets an empty error response", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })))

        await expect(deleteYouTubeChannel(8))
            .rejects.toThrow("Failed to delete YouTube channel (503)")
    })
})
