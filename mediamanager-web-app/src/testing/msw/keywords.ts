import type { KeywordDto } from "@/api/keywords";
import { makeKeyword } from "@/testing/keyword-fixtures";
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
            const keyword = makeKeyword({ id: keywords.length + 100, name, groups });
            keywords = [...keywords, keyword];
            return response(201).json(keyword);
        }),

        http.patch("/keywords/{id}", async ({ params, request, response }) => {
            const { name, groups } = await request.json();
            const id = Number(params.id);
            keywords = keywords.map((keyword) => {
                if (keyword.id !== id) {
                    return keyword;
                }
                // A new group starts unused, the others keep their use.
                const usage = groups.map((group) => (
                    keyword.usage.find((item) => item.group === group) ?? { group, videoIds: [], highlightIds: [], rating: null }
                ));
                return { ...keyword, name, groups, usage };
            });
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
