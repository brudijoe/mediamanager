import { describe, expect, it, vi } from "vitest";
import { forwardApiRequest, isApiRequest, type ApiRequest } from "./forward";

const request: ApiRequest = { type: "api", method: "POST", path: "/videos", body: { url: "x" } };

function dependencies(fetch: typeof globalThis.fetch, hasAccess = true) {
    return {
        baseUrl: async () => "http://localhost:5173",
        hasAccess: async () => hasAccess,
        fetch,
    };
}

describe("forwardApiRequest", () => {
    it("sends the request to the API of the configured Mediamanager", async () => {
        const fetch = vi.fn(async () => new Response(JSON.stringify({ id: 1 }), { status: 201 }));

        const response = await forwardApiRequest(request, dependencies(fetch));

        expect(response).toEqual({ status: 201, body: { id: 1 } });
        expect(fetch).toHaveBeenCalledWith("http://localhost:5173/api/videos", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: "x" }),
        });
    });

    it("passes on API errors with their status", async () => {
        const fetch = vi.fn(async () => new Response(JSON.stringify({ error: "Video not found." }), { status: 404 }));

        expect(await forwardApiRequest(request, dependencies(fetch))).toEqual({ status: 404, body: { error: "Video not found." } });
    });

    it("explains how to fix an unreachable Mediamanager", async () => {
        const fetch = vi.fn(async () => {
            throw new TypeError("Failed to fetch");
        });

        const response = await forwardApiRequest(request, dependencies(fetch));

        expect(response.status).toBe(0);
        expect(response.body).toEqual({ error: expect.stringContaining("not reachable at http://localhost:5173") });
    });

    it("asks for access before sending anything", async () => {
        const fetch = vi.fn();

        const response = await forwardApiRequest(request, dependencies(fetch, false));

        expect(response.body).toEqual({ error: "Allow access to http://localhost:5173 in the extension options." });
        expect(fetch).not.toHaveBeenCalled();
    });

    it("accepts an empty answer", async () => {
        const fetch = vi.fn(async () => new Response(null, { status: 204 }));

        expect(await forwardApiRequest(request, dependencies(fetch))).toEqual({ status: 204, body: null });
    });

    it("answers a picture as a data: URL", async () => {
        const bytes = new Uint8Array([82, 73, 70, 70]);
        const fetch = vi.fn(async () => new Response(bytes, { status: 200, headers: { "Content-Type": "image/webp" } }));
        const imageRequest: ApiRequest = { type: "api", method: "GET", path: "/images/highlights/1.webp", image: true };

        const response = await forwardApiRequest(imageRequest, dependencies(fetch));

        expect(response).toEqual({ status: 200, body: { dataUrl: "data:image/webp;base64,UklGRg==" } });
        expect(fetch).toHaveBeenCalledWith("http://localhost:5173/api/images/highlights/1.webp", { method: "GET" });
    });

    it("passes on the error when a picture is missing", async () => {
        const fetch = vi.fn(async () => new Response(JSON.stringify({ error: "Image not found." }), { status: 404 }));
        const imageRequest: ApiRequest = { type: "api", method: "GET", path: "/images/highlights/1.webp", image: true };

        expect(await forwardApiRequest(imageRequest, dependencies(fetch))).toEqual({ status: 404, body: { error: "Image not found." } });
    });
});

describe("isApiRequest", () => {
    it("accepts only API requests with a known method and an absolute path", () => {
        expect(isApiRequest(request)).toBe(true);
        expect(isApiRequest({ ...request, method: "OPTIONS" })).toBe(false);
        // PUT sends a highlight's picture.
        expect(isApiRequest({ ...request, method: "PUT" })).toBe(true);
        expect(isApiRequest({ ...request, method: "DELETE" })).toBe(true);
        expect(isApiRequest({ ...request, path: "videos" })).toBe(false);
        expect(isApiRequest({ type: "other" })).toBe(false);
        expect(isApiRequest(null)).toBe(false);
    });
});
