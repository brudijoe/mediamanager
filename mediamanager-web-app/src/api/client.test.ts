import { HttpResponse } from "msw";
import { describe, expect } from "vitest";
import { AlreadyAddedError, ApiError, isDatabaseUnavailable } from "@/api/api-error";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { api, request } from "./client";

// Every API function goes through `request`, so its errors are checked once here.
// Which path and body each function sends is checked by the type check (openapi.yaml).
describe("request", () => {
    test("shows the backend's message and keeps the HTTP status", async ({ worker }) => {
        worker.use(http.post("/videos", ({ response }) =>
            response(400).json({ error: "Please provide a valid YouTube video URL." })));

        const error = await request(api.POST("/videos", { body: { url: "not a link" } }), "Failed to save video")
            .catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(ApiError);
        expect(error).toMatchObject({ message: "Please provide a valid YouTube video URL.", status: 400 });
    });

    test("names the saved video, album or channel when it already exists", async ({ worker }) => {
        worker.use(
            http.post("/videos", ({ response }) =>
                response(409).json({ error: "This video has already been added.", videoId: 71 })),
            http.post("/albums", ({ response }) =>
                response(409).json({ error: "This album has already been added.", albumId: 5 })),
            http.post("/artists/{artistId}/youtube-channels", ({ response }) =>
                response(409).json({ error: "This channel has already been added.", channelId: 8 })),
        );

        const errors = await Promise.all([
            request(api.POST("/videos", { body: { url: "https://youtu.be/wfaL-baiNUo" } }), "Failed").catch((caught: unknown) => caught),
            request(api.POST("/albums", { body: { url: "https://music.youtube.com/playlist?list=OLAK5uy_x" } }), "Failed").catch((caught: unknown) => caught),
            request(api.POST("/artists/{artistId}/youtube-channels", {
                params: { path: { artistId: 1 } },
                body: { url: "https://www.youtube.com/@triplescosmos", type: "official" },
            }), "Failed").catch((caught: unknown) => caught),
        ]);

        for (const error of errors) {
            expect(error).toBeInstanceOf(AlreadyAddedError);
        }
        expect(errors.map((error) => (error as AlreadyAddedError).existingId)).toEqual([71, 5, 8]);
    });

    test("names what failed and the status when the answer has no message", async ({ worker }) => {
        worker.use(http.delete("/keywords/{id}", () => new HttpResponse(null, { status: 503 })));

        const error = await request(api.DELETE("/keywords/{id}", { params: { path: { id: 3 } } }), "Failed to delete keyword")
            .catch((caught: unknown) => caught);

        expect(error).toMatchObject({ message: "Failed to delete keyword (503)", status: 503 });
        // The page then hints that the database is offline.
        expect(isDatabaseUnavailable(error)).toBe(true);
    });

    test("fails with a network error, not an ApiError, when the backend is not reachable", async ({ worker }) => {
        worker.use(http.get("/videos", () => HttpResponse.error()));

        const error = await request(api.GET("/videos"), "Failed to load videos").catch((caught: unknown) => caught);

        // shouldRetryQuery retries these, but not 4xx ApiErrors.
        expect(error).toBeInstanceOf(TypeError);
    });
});
