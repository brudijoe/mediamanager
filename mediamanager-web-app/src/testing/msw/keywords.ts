import type { KeywordDto } from "@/api/keywords";
import { http } from "./http";

/**
 * A fake keywords backend that remembers changes: an added, renamed or deleted keyword
 * shows up in the next `GET /keywords`, like with the real one. Tests add
 * `backend.handlers` to the worker.
 */
export function createKeywordBackend(initialKeywords: KeywordDto[]) {
    let keywords = [...initialKeywords];

    const handlers = [
        http.get("/keywords", ({ response }) => response(200).json({ keywords })),

        http.post("/keywords", async ({ request, response }) => {
            const { name, groups } = await request.json();
            const keyword = { id: keywords.length + 100, name, groups, videoCount: 0, highlightCount: 0 };
            keywords = [...keywords, keyword];
            return response(201).json(keyword);
        }),

        http.patch("/keywords/{id}", async ({ params, request, response }) => {
            const { name, groups } = await request.json();
            const id = Number(params.id);
            keywords = keywords.map((keyword) => (keyword.id === id ? { ...keyword, name, groups } : keyword));
            return response(200).json({ id, name, groups });
        }),

        http.delete("/keywords/{id}", ({ params, response }) => {
            const id = Number(params.id);
            keywords = keywords.filter((keyword) => keyword.id !== id);
            return response(204).empty();
        }),
    ];

    return {
        handlers,
        /** The keywords as the fake backend has them now. */
        get keywords() {
            return keywords;
        },
    };
}
