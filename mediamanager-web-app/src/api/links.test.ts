import { afterEach, describe, expect, it, vi } from "vitest"
import { ApiError, isDatabaseUnavailable } from "@/api/api-error"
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

afterEach(() => {
    vi.unstubAllGlobals()
})

describe("links API", () => {
    it("loads links from the API", async () => {
        const links = [{
            id: 1,
            url: "https://youtube.com/watch?v=abc",
            thumbnailUrl: "https://i.ytimg.com/vi/abc/hqdefault.jpg",
            title: "Video",
            description: null,
            channelName: null,
            channelId: null,
            publishedAt: null,
            englishSubtitles: null,
            subtitleCheckedAt: null,
            subtitleCheckFailed: false,
            positionSeconds: null,
            durationSeconds: null,
            rating: null,
            status: "to-watch",
            artistId: 1,
            artistName: "tripleS",
            artistGenre: "K-Pop",
            isCollaboration: false,
            members: [],
            highlights: [],
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        }]
        const fetchMock = vi.fn().mockResolvedValue(Response.json({ links }))
        vi.stubGlobal("fetch", fetchMock)

        await expect(fetchLinks()).resolves.toEqual(links)
        expect(fetchMock).toHaveBeenCalledWith("/api/links")
    })

    it("sends a link as JSON when creating a link", async () => {
        const createdLink = {
            id: 2,
            url: "https://youtube.com/watch?v=abc",
            thumbnailUrl: "https://i.ytimg.com/vi/abc/hqdefault.jpg",
            title: null,
            description: null,
            channelName: null,
            channelId: null,
            publishedAt: null,
            englishSubtitles: null,
            subtitleCheckedAt: null,
            subtitleCheckFailed: false,
            positionSeconds: null,
            durationSeconds: null,
            rating: null,
            status: "to-watch",
            artistId: 1,
            artistName: "tripleS",
            artistGenre: "K-Pop",
            isCollaboration: false,
            members: [],
            highlights: [],
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        }
        const fetchMock = vi.fn().mockResolvedValue(Response.json(createdLink))
        vi.stubGlobal("fetch", fetchMock)

        const input = { url: "https://youtube.com/watch?v=abc" }
        await expect(createLink(input)).resolves.toEqual(createdLink)
        expect(fetchMock).toHaveBeenCalledWith("/api/links", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(input),
        })
    })

    it("shows the API error when the link already exists", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
            Response.json({ error: "This link has already been added." }, { status: 409 }),
        ))

        await expect(createLink({
            url: "https://youtube.com/watch?v=abc",
        }))
            .rejects.toThrow("This link has already been added.")
    })

    it("shows the API validation error for an invalid YouTube URL", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
            Response.json({ error: "Please provide a valid YouTube video URL." }, { status: 400 }),
        ))

        await expect(createLink({
            url: "https://www.yo",
        }))
            .rejects.toThrow("Please provide a valid YouTube video URL.")
    })

    it("shows the API error when the database is unavailable", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
            Response.json({ error: "The database is unavailable." }, { status: 503 }),
        ))

        await expect(createLink({
            url: "https://www.youtube.com/watch?v=F4hDOZJ3Q2s",
        }))
            .rejects.toThrow("The database is unavailable.")
    })

    it("keeps the HTTP status when loading fails", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
            Response.json({ error: "The database is unavailable." }, { status: 503 }),
        ))

        const error = await fetchLinks().catch((caught: unknown) => caught)

        expect(error).toBeInstanceOf(ApiError)
        expect(isDatabaseUnavailable(error)).toBe(true)
    })

    it("deletes a link by id", async () => {
        const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
        vi.stubGlobal("fetch", fetchMock)

        await expect(deleteLink(3)).resolves.toBeUndefined()
        expect(fetchMock).toHaveBeenCalledWith("/api/links/3", { method: "DELETE" })
    })

    it("refreshes metadata for a saved link", async () => {
        const fetchMock = vi.fn().mockResolvedValue(Response.json({ subtitleCheckFailed: false }))
        vi.stubGlobal("fetch", fetchMock)

        await expect(refreshLinkMetadata(3)).resolves.toBeUndefined()
        expect(fetchMock).toHaveBeenCalledWith("/api/links/3/refresh", { method: "POST" })
    })

    it("updates description, date, rating, and status", async () => {
        const fetchMock = vi.fn().mockResolvedValue(Response.json({
            description: "A funny clip",
            publishedAt: "2026-11-30",
            rating: 8,
            status: "watched",
        }))
        vi.stubGlobal("fetch", fetchMock)

        const details: LinkDetailsInput = {
            description: "A funny clip",
            publishedAt: "2026-11-30",
            rating: 8,
            status: "watched" as const,
            artistId: 1,
            isCollaboration: false,
            memberIds: [],
            keywords: ["funny"],
        }
        await expect(updateLinkDetails({ id: 3, details })).resolves.toBeUndefined()
        expect(fetchMock).toHaveBeenCalledWith("/api/links/3", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(details),
        })
    })

    it("creates and updates a video highlight using its link-scoped API", async () => {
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
        const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(Response.json(savedHighlight)))
        vi.stubGlobal("fetch", fetchMock)

        await expect(saveVideoHighlight({ linkId: 11, highlight })).resolves.toEqual(savedHighlight)
        await expect(saveVideoHighlight({ linkId: 11, highlightId: 101, highlight }))
            .resolves.toEqual(savedHighlight)
        expect(fetchMock).toHaveBeenNthCalledWith(1, "/api/links/11/highlights", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(highlight),
        })
        expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/links/11/highlights/101", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(highlight),
        })
    })

    it("deletes a video highlight", async () => {
        const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
        vi.stubGlobal("fetch", fetchMock)

        await expect(deleteVideoHighlight({ linkId: 11, highlightId: 101 })).resolves.toBeUndefined()
        expect(fetchMock).toHaveBeenCalledWith("/api/links/11/highlights/101", { method: "DELETE" })
    })

    it("shows a clear error when metadata refresh fails", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
            Response.json({ error: "Video metadata could not be refreshed." }, { status: 502 }),
        ))

        await expect(refreshLinkMetadata(3)).rejects.toThrow("Video metadata could not be refreshed.")
    })

    it("shows the server's message when too many videos are added at once", async () => {
        const message = "Too many requests to YouTube. Please wait a minute and try again."
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: message }, { status: 429 })))

        await expect(createLink({ url: "https://youtu.be/wfaL-baiNUo" })).rejects.toThrow(message)
    })

    it("shows the server-provided cooldown error", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
            Response.json({ error: "Refresh cooldown active.", refreshRemainingMs: 120_000 }, { status: 429 }),
        ))

        await expect(refreshLinkMetadata(3)).rejects.toThrow("Refresh cooldown active.")
    })

    it.each([
        ["fetchLinks", () => fetchLinks(), "Failed to load links (500)"],
        [
            "createLink",
            () => createLink({
                url: "https://youtube.com/watch?v=abc",
            }),
            "Failed to save video (500)",
        ],
        [
            "updateLinkDetails",
            () => updateLinkDetails({
                id: 1,
                details: {
                    description: null,
                    publishedAt: null,
                    rating: null,
                    status: "to-watch",
                    artistId: null,
                    isCollaboration: false,
                    memberIds: [],
                    keywords: [],
                },
            }),
            "Failed to update video details (500)",
        ],
        ["deleteLink", () => deleteLink(1), "Failed to delete link (500)"],
        ["refreshLinkMetadata", () => refreshLinkMetadata(1), "Failed to refresh video metadata (500)"],
    ])("surfaces HTTP failures for %s", async (_name, invoke, message) => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 500 })))

        await expect(invoke()).rejects.toThrow(message)
    })
})