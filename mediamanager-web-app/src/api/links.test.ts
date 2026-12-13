import { HttpResponse } from "msw"
import { describe, expect } from "vitest"
import { ApiError, isDatabaseUnavailable } from "@/api/api-error"
import { testLink } from "@/testing/link-fixtures"
import { http } from "@/testing/msw/http"
import { test } from "@/testing/msw/test"
import type { HighlightInput, LinkDetailsInput } from "@/types/types"
import {
    createLink,
    deleteLink,
    deleteVideoHighlight,
    fetchLinks,
    refreshLinkMetadata,
    saveVideoHighlight,
    updateLinkDetails,
} from "./links"

const details: LinkDetailsInput = {
    description: "A funny clip",
    publishedAt: "2026-11-30",
    rating: 8,
    status: "watched",
    artistId: 1,
    isCollaboration: false,
    memberIds: [],
    keywords: ["funny"],
}

describe("links API", () => {
    test("loads links from the API", async ({ worker }) => {
        worker.use(http.get("/links", ({ response }) => response(200).json({ links: [testLink] })))

        await expect(fetchLinks()).resolves.toEqual([testLink])
    })

    test("sends a link as JSON when creating a link", async ({ worker }) => {
        let sent: unknown
        worker.use(http.post("/links", async ({ request, response }) => {
            sent = await request.json()
            return response(201).json(testLink)
        }))

        await expect(createLink({ url: testLink.url })).resolves.toEqual(testLink)
        expect(sent).toEqual({ url: testLink.url })
    })

    test("shows the API error when the link already exists", async ({ worker }) => {
        worker.use(http.post("/links", ({ response }) =>
            response(409).json({ error: "This link has already been added." })))

        await expect(createLink({ url: "https://youtube.com/watch?v=abc" }))
            .rejects.toThrow("This link has already been added.")
    })

    test("shows the API validation error for an invalid YouTube URL", async ({ worker }) => {
        worker.use(http.post("/links", ({ response }) =>
            response(400).json({ error: "Please provide a valid YouTube video URL." })))

        await expect(createLink({ url: "https://www.yo" }))
            .rejects.toThrow("Please provide a valid YouTube video URL.")
    })

    test("shows the API error when the database is unavailable", async ({ worker }) => {
        worker.use(http.post("/links", ({ response }) =>
            response(503).json({ error: "The database is unavailable." })))

        await expect(createLink({ url: "https://www.youtube.com/watch?v=F4hDOZJ3Q2s" }))
            .rejects.toThrow("The database is unavailable.")
    })

    test("keeps the HTTP status when loading fails", async ({ worker }) => {
        worker.use(http.get("/links", ({ response }) =>
            response(503).json({ error: "The database is unavailable." })))

        const error = await fetchLinks().catch((caught: unknown) => caught)

        expect(error).toBeInstanceOf(ApiError)
        expect(isDatabaseUnavailable(error)).toBe(true)
    })

    test("fails with a network error, not an ApiError, when the backend is not reachable", async ({ worker }) => {
        worker.use(http.get("/links", () => HttpResponse.error()))

        const error = await fetchLinks().catch((caught: unknown) => caught)

        // shouldRetryQuery retries these, but not 4xx ApiErrors.
        expect(error).toBeInstanceOf(TypeError)
    })

    test("deletes a link by id", async ({ worker }) => {
        let deletedId: string | undefined
        worker.use(http.delete("/links/{id}", ({ params, response }) => {
            deletedId = params.id
            return response(204).empty()
        }))

        await expect(deleteLink(3)).resolves.toBeUndefined()
        expect(deletedId).toBe("3")
    })

    test("refreshes metadata for a saved link", async ({ worker }) => {
        let refreshedId: string | undefined
        worker.use(http.post("/links/{id}/refresh", ({ params, response }) => {
            refreshedId = params.id
            return response(200).json(testLink)
        }))

        await expect(refreshLinkMetadata(3)).resolves.toBeUndefined()
        expect(refreshedId).toBe("3")
    })

    test("updates description, date, rating, and status", async ({ worker }) => {
        let sent: unknown
        worker.use(http.patch("/links/{id}", async ({ params, request, response }) => {
            sent = { id: params.id, body: await request.json() }
            // The backend answers with the saved details.
            return response(200).json(details)
        }))

        await expect(updateLinkDetails({ id: 3, details })).resolves.toBeUndefined()
        expect(sent).toEqual({ id: "3", body: details })
    })

    test("creates and updates a video highlight using its link-scoped API", async ({ worker }) => {
        const highlight: HighlightInput = {
            description: "Funny thing happened",
            positionSeconds: 325,
            memberIds: [21, 22],
            keywords: ["funny", "cute"],
        }
        const savedHighlight = {
            id: 101,
            linkId: 11,
            description: highlight.description,
            positionSeconds: highlight.positionSeconds,
            members: [],
            keywords: highlight.keywords,
            createdAt: "2026-03-10T00:00:00.000Z",
            updatedAt: "2026-03-10T00:00:00.000Z",
        }
        const sent: unknown[] = []
        worker.use(
            http.post("/links/{id}/highlights", async ({ params, request, response }) => {
                sent.push({ create: params.id, body: await request.json() })
                return response(201).json(savedHighlight)
            }),
            http.patch("/links/{id}/highlights/{highlightId}", async ({ params, request, response }) => {
                sent.push({ update: [params.id, params.highlightId], body: await request.json() })
                return response(200).json(savedHighlight)
            }),
        )

        await expect(saveVideoHighlight({ linkId: 11, highlight })).resolves.toEqual(savedHighlight)
        await expect(saveVideoHighlight({ linkId: 11, highlightId: 101, highlight }))
            .resolves.toEqual(savedHighlight)
        expect(sent).toEqual([
            { create: "11", body: highlight },
            { update: ["11", "101"], body: highlight },
        ])
    })

    test("deletes a video highlight", async ({ worker }) => {
        let deleted: string[] = []
        worker.use(http.delete("/links/{id}/highlights/{highlightId}", ({ params, response }) => {
            deleted = [params.id, params.highlightId]
            return response(204).empty()
        }))

        await expect(deleteVideoHighlight({ linkId: 11, highlightId: 101 })).resolves.toBeUndefined()
        expect(deleted).toEqual(["11", "101"])
    })

    test("shows a clear error when metadata refresh fails", async ({ worker }) => {
        worker.use(http.post("/links/{id}/refresh", ({ response }) =>
            response(502).json({ error: "Video metadata could not be refreshed." })))

        await expect(refreshLinkMetadata(3)).rejects.toThrow("Video metadata could not be refreshed.")
    })

    test("shows the server's message when too many videos are added at once", async ({ worker }) => {
        const message = "Too many requests to YouTube. Please wait a minute and try again."
        worker.use(http.post("/links", ({ response }) => response(429).json({ error: message })))

        await expect(createLink({ url: "https://youtu.be/wfaL-baiNUo" })).rejects.toThrow(message)
    })

    test("shows the server-provided cooldown error", async ({ worker }) => {
        worker.use(http.post("/links/{id}/refresh", ({ response }) =>
            response(429).json({ error: "Refresh cooldown active.", refreshRemainingMs: 120_000 })))

        await expect(refreshLinkMetadata(3)).rejects.toThrow("Refresh cooldown active.")
    })

    test.for([
        ["fetchLinks", () => fetchLinks(), "Failed to load links (500)"],
        ["createLink", () => createLink({ url: "https://youtube.com/watch?v=abc" }), "Failed to save video (500)"],
        ["updateLinkDetails", () => updateLinkDetails({ id: 1, details }), "Failed to update video details (500)"],
        ["deleteLink", () => deleteLink(1), "Failed to delete link (500)"],
        ["refreshLinkMetadata", () => refreshLinkMetadata(1), "Failed to refresh video metadata (500)"],
    ] as const)("surfaces HTTP failures for %s", async ([, invoke, message], { worker }) => {
        // An empty 500, e.g. from the proxy, has no message of its own.
        worker.use(
            http.get("/links", () => new HttpResponse(null, { status: 500 })),
            http.post("/links", () => new HttpResponse(null, { status: 500 })),
            http.patch("/links/{id}", () => new HttpResponse(null, { status: 500 })),
            http.delete("/links/{id}", () => new HttpResponse(null, { status: 500 })),
            http.post("/links/{id}/refresh", () => new HttpResponse(null, { status: 500 })),
        )

        await expect(invoke()).rejects.toThrow(message)
    })
})
