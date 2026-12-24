import { api, request } from "@/api/client";
import type { components } from "@/api/generated/openapi";

export type KeywordDto = components["schemas"]["Keyword"];
export type KeywordInput = components["schemas"]["KeywordInput"];

export async function fetchKeywords(): Promise<KeywordDto[]> {
    const result = await request(api.GET("/keywords"), "Failed to load keywords");
    return result.keywords;
}

export function createKeyword(input: KeywordInput): Promise<KeywordDto> {
    return request(api.POST("/keywords", { body: input }), "Failed to add keyword");
}

export async function deleteKeyword(id: number): Promise<void> {
    await request(api.DELETE("/keywords/{id}", { params: { path: { id } } }), "Failed to delete keyword");
}

export async function updateKeyword({ id, input }: { id: number; input: KeywordInput }): Promise<void> {
    await request(
        api.PATCH("/keywords/{id}", { params: { path: { id } }, body: input }),
        "Failed to save keyword",
    );
}
