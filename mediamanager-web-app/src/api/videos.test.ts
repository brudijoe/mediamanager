import { HttpResponse } from "msw"
import { describe, expect } from "vitest"
import { AlreadyAddedError, ApiError, isDatabaseUnavailable } from "@/api/api-error"
import { testVideo } from "@/testing/video-fixtures"
import { http } from "@/testing/msw/http"
import { test } from "@/testing/msw/test"
import type { HighlightInput, VideoDetailsInput } from "@/types/types"
import {
    createVideo,
    deleteVideo,
    deleteVideoHighlight,
    fetchVideos,
    refreshVideoMetadata,
    saveVideoHighlight,
    updateVideoDetails,
} from "./videos"

const details: VideoDetailsInput = {
    description: "A funny clip",
    publishedAt: "2026-11-30",
    rating: 8,
    skipped: false,
    status: "watched",
    artistId: 1,
    isCollaboration: false,
    memberIds: [],
    keywords: ["funny"],
}

describe("videos API", () => {
    test("loads videos from the API", async ({ worker }) => {
        worker.use(http.get("/videos", ({ response }) => response(200).json({ videos: [testVideo] })))

        await expect(fetchVideos()).resolves.toEqual([testVideo])
    })

    test("sends the URL as JSON when creating a video", async ({ worker }) => {
        let sent: unknown
        worker.use(http.post("/videos", async ({ request, response }) => {
            sent = await request.json()
            return response(201).json(testVideo)
        }))

        await expect(createVideo({ url: testVideo.url })).resolves.toEqual(testVideo)
        expect(sent).toEqual({ url: testVideo.url })
    })

    test("names the saved video when the video already exists", async ({ worker }) => {
        worker.use(http.post("/videos", ({ response }) =>
            response(409).json({ error: "This video has already been added.", videoId: 71 })))

        const error = await createVideo({ url: "https://youtube.com/watch?v=abc" }).catch((caught: unknown) => caught)

        expect(error).toBeInstanceOf(AlreadyAddedError)
        expect(error).toMatchObject({ message: "This video has already been added.", status: 409, existingId: 71 })
    })

    test("shows the API validation error for an invalid YouTube URL", async ({ worker }) => {
        worker.use(http.post("/videos", ({ response }) =>
            response(400).json({ error: "Please provide a valid YouTube video URL." })))

        await expect(createVideo({ url: "https://www.yo" }))
            .rejects.toThrow("Please provide a valid YouTube video URL.")
    })

    test("shows the API error when the database is unavailable", async ({ worker }) => {
        worker.use(http.post("/videos", ({ response }) =>
            response(503).json({ error: "The database is unavailable." })))

        await expect(createVideo({ url: "https://www.youtube.com/watch?v=F4hDOZJ3Q2s" }))
            .rejects.toThrow("The database is unavailable.")
    })

    test("keeps the HTTP status when loading fails", async ({ worker }) => {
        worker.use(http.get("/videos", ({ response }) =>
            response(503).json({ error: "The database is unavailable." })))

        const error = await fetchVideos().catch((caught: unknown) => caught)

        expect(error).toBeInstanceOf(ApiError)
        expect(isDatabaseUnavailable(error)).toBe(true)
    })

    test("fails with a network error, not an ApiError, when the backend is not reachable", async ({ worker }) => {
        worker.use(http.get("/videos", () => HttpResponse.error()))

        const error = await fetchVideos().catch((caught: unknown) => caught)

        // shouldRetryQuery retries these, but not 4xx ApiErrors.
        expect(error).toBeInstanceOf(TypeError)
    })

    test("deletes a video by id", async ({ worker }) => {
        let deletedId: string | undefined
        worker.use(http.delete("/videos/{id}", ({ params, response }) => {
            deletedId = params.id
            return response(204).empty()
        }))

        await expect(deleteVideo(3)).resolves.toBeUndefined()
        expect(deletedId).toBe("3")
    })

    test("refreshes metadata for a saved video", async ({ worker }) => {
        let refreshedId: string | undefined
        worker.use(http.post("/videos/{id}/refresh", ({ params, response }) => {
            refreshedId = params.id
            return response(200).json(testVideo)
        }))

        await expect(refreshVideoMetadata(3)).resolves.toBeUndefined()
        expect(refreshedId).toBe("3")
    })

    test("updates description, date, rating, and status", async ({ worker }) => {
        let sent: unknown
        worker.use(http.patch("/videos/{id}", async ({ params, request, response }) => {
            sent = { id: params.id, body: await request.json() }
            // The backend answers with the saved details.
            return response(200).json(details)
        }))

        await expect(updateVideoDetails({ id: 3, details })).resolves.toBeUndefined()
        expect(sent).toEqual({ id: "3", body: details })
    })

    test("creates and updates a video highlight using its video-scoped API", async ({ worker }) => {
        const highlight: HighlightInput = {
            description: "Funny thing happened",
            positionSeconds: 325,
            endSeconds: null,
            rating: null,
            memberIds: [21, 22],
            keywords: ["funny", "cute"],
        }
        const savedHighlight = {
            id: 101,
            videoId: 11,
            description: highlight.description,
            positionSeconds: highlight.positionSeconds,
            endSeconds: highlight.endSeconds,
            rating: highlight.rating,
            members: [],
            keywords: highlight.keywords,
            imageFile: null,
            createdAt: "2026-03-10T00:00:00.000Z",
            updatedAt: "2026-03-10T00:00:00.000Z",
        }
        const sent: unknown[] = []
        worker.use(
            http.post("/videos/{id}/highlights", async ({ params, request, response }) => {
                sent.push({ create: params.id, body: await request.json() })
                return response(201).json(savedHighlight)
            }),
            http.patch("/videos/{id}/highlights/{highlightId}", async ({ params, request, response }) => {
                sent.push({ update: [params.id, params.highlightId], body: await request.json() })
                return response(200).json(savedHighlight)
            }),
        )

        await expect(saveVideoHighlight({ videoId: 11, highlight })).resolves.toEqual(savedHighlight)
        await expect(saveVideoHighlight({ videoId: 11, highlightId: 101, highlight }))
            .resolves.toEqual(savedHighlight)
        expect(sent).toEqual([
            { create: "11", body: highlight },
            { update: ["11", "101"], body: highlight },
        ])
    })

    test("deletes a video highlight", async ({ worker }) => {
        let deleted: string[] = []
        worker.use(http.delete("/videos/{id}/highlights/{highlightId}", ({ params, response }) => {
            deleted = [params.id, params.highlightId]
            return response(204).empty()
        }))

        await expect(deleteVideoHighlight({ videoId: 11, highlightId: 101 })).resolves.toBeUndefined()
        expect(deleted).toEqual(["11", "101"])
    })

    test("treats a highlight that is already gone as deleted", async ({ worker }) => {
        worker.use(http.delete("/videos/{id}/highlights/{highlightId}", ({ response }) =>
            response(404).json({ error: "Highlight not found." })))

        await expect(deleteVideoHighlight({ videoId: 11, highlightId: 101 })).resolves.toBeUndefined()
    })

    test("still reports other failures when deleting a highlight", async ({ worker }) => {
        worker.use(http.delete("/videos/{id}/highlights/{highlightId}", ({ response }) =>
            response(503).json({ error: "The database is unavailable." })))

        await expect(deleteVideoHighlight({ videoId: 11, highlightId: 101 })).rejects.toThrow("Failed to delete video highlight (503)")
    })

    test("shows a clear error when metadata refresh fails", async ({ worker }) => {
        worker.use(http.post("/videos/{id}/refresh", ({ response }) =>
            response(502).json({ error: "Video metadata could not be refreshed." })))

        await expect(refreshVideoMetadata(3)).rejects.toThrow("Video metadata could not be refreshed.")
    })

    test("shows the server's message when too many videos are added at once", async ({ worker }) => {
        const message = "Too many requests to YouTube. Please wait a minute and try again."
        worker.use(http.post("/videos", ({ response }) => response(429).json({ error: message })))

        await expect(createVideo({ url: "https://youtu.be/wfaL-baiNUo" })).rejects.toThrow(message)
    })

    test("shows the server-provided cooldown error", async ({ worker }) => {
        worker.use(http.post("/videos/{id}/refresh", ({ response }) =>
            response(429).json({ error: "Refresh cooldown active.", refreshRemainingMs: 120_000 })))

        await expect(refreshVideoMetadata(3)).rejects.toThrow("Refresh cooldown active.")
    })

    test.for([
        ["fetchVideos", () => fetchVideos(), "Failed to load videos (500)"],
        ["createVideo", () => createVideo({ url: "https://youtube.com/watch?v=abc" }), "Failed to save video (500)"],
        ["updateVideoDetails", () => updateVideoDetails({ id: 1, details }), "Failed to update video details (500)"],
        ["deleteVideo", () => deleteVideo(1), "Failed to delete video (500)"],
        ["refreshVideoMetadata", () => refreshVideoMetadata(1), "Failed to refresh video metadata (500)"],
    ] as const)("surfaces HTTP failures for %s", async ([, invoke, message], { worker }) => {
        // An empty 500, e.g. from the proxy, has no message of its own.
        worker.use(
            http.get("/videos", () => new HttpResponse(null, { status: 500 })),
            http.post("/videos", () => new HttpResponse(null, { status: 500 })),
            http.patch("/videos/{id}", () => new HttpResponse(null, { status: 500 })),
            http.delete("/videos/{id}", () => new HttpResponse(null, { status: 500 })),
            http.post("/videos/{id}/refresh", () => new HttpResponse(null, { status: 500 })),
        )

        await expect(invoke()).rejects.toThrow(message)
    })
})
