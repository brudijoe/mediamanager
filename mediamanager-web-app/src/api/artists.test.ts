import { HttpResponse } from "msw"
import { describe, expect } from "vitest"
import { http } from "@/testing/msw/http"
import { test } from "@/testing/msw/test"
import {
    createYouTubeChannel,
    deleteYouTubeChannel,
    fetchArtists,
    updateArtist,
    updateYouTubeChannel,
} from "./artists"

const artist = {
    id: 1,
    name: "tripleS",
    type: "group" as const,
    gender: "female" as const,
    status: "active" as const,
    debutDate: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
}

const channel = {
    id: 8,
    artistId: 1,
    name: "PandanimRS",
    url: "https://www.youtube.com/@PandanimRS/videos",
    type: "official" as const,
    imageFile: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
}

describe("artists API", () => {
    test("loads the artist list", async ({ worker }) => {
        const artists = [{ ...artist, members: [], youtubeChannels: [] }]
        worker.use(http.get("/artists", ({ response }) => response(200).json({ artists })))

        await expect(fetchArtists()).resolves.toEqual(artists)
    })

    test("updates an artist by id", async ({ worker }) => {
        let sent: unknown
        worker.use(http.patch("/artists/{id}", async ({ params, request, response }) => {
            sent = { id: params.id, body: await request.json() }
            return response(200).json(artist)
        }))

        await updateArtist({ id: 1, name: "tripleS", type: "band" })

        expect(sent).toEqual({ id: "1", body: { name: "tripleS", type: "band" } })
    })

    test("creates, updates, and deletes artist YouTube channels", async ({ worker }) => {
        const sent: unknown[] = []
        worker.use(
            http.post("/artists/{artistId}/youtube-channels", async ({ params, request, response }) => {
                sent.push({ create: params.artistId, body: await request.json() })
                return response(201).json(channel)
            }),
            http.patch("/artists/youtube-channels/{id}", async ({ params, request, response }) => {
                sent.push({ update: params.id, body: await request.json() })
                return response(200).json(channel)
            }),
            http.delete("/artists/youtube-channels/{id}", ({ params, response }) => {
                sent.push({ delete: params.id })
                return response(204).empty()
            }),
        )

        await createYouTubeChannel({ artistId: 1, url: channel.url, type: "official" })
        await updateYouTubeChannel({ id: channel.id, url: channel.url, type: "fan" })
        await deleteYouTubeChannel(channel.id)

        expect(sent).toEqual([
            { create: "1", body: { url: channel.url, type: "official" } },
            { update: "8", body: { url: channel.url, type: "fan" } },
            { delete: "8" },
        ])
    })

    test("surfaces the backend error when adding a channel returns 502", async ({ worker }) => {
        worker.use(http.post("/artists/{artistId}/youtube-channels", ({ response }) =>
            response(502).json({ error: "Could not retrieve the YouTube channel name." })))

        await expect(createYouTubeChannel({ artistId: 1, url: "https://www.youtube.com/@example", type: "official" }))
            .rejects.toThrow("Could not retrieve the YouTube channel name.")
    })

    test("uses a status-based error when deleting a channel gets an empty error response", async ({ worker }) => {
        worker.use(http.delete("/artists/youtube-channels/{id}", () => new HttpResponse(null, { status: 503 })))

        await expect(deleteYouTubeChannel(8))
            .rejects.toThrow("Failed to delete YouTube channel (503)")
    })
})
