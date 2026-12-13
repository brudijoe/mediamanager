import type { KeywordDto } from "@/api/keywords";
import { http } from "./http";

/**
 * A fake keywords backend that remembers changes: an added or renamed keyword
 * shows up in the next `GET /keywords`, like with the real one.
 */
export function keywordHandlers(initialKeywords: KeywordDto[]) {
    let keywords = [...initialKeywords];

    return [
        http.get("/keywords", ({ response }) => response(200).json({ keywords })),

        http.post("/keywords", async ({ request, response }) => {
            const { name } = await request.json();
            const keyword = { id: keywords.length + 100, name, videoCount: 0, highlightCount: 0 };
            keywords = [...keywords, keyword];
            return response(201).json(keyword);
        }),

        http.patch("/keywords/{id}", async ({ params, request, response }) => {
            const { name } = await request.json();
            const id = Number(params.id);
            keywords = keywords.map((keyword) => (keyword.id === id ? { ...keyword, name } : keyword));
            return response(200).json({ id, name });
        }),
    ];
}
