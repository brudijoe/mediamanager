import { api, request } from "@/api/client";
import type { components } from "@/api/generated/openapi";

export type KeywordDto = components["schemas"]["Keyword"];

export async function fetchKeywords(): Promise<KeywordDto[]> {
    const result = await request(api.GET("/keywords"), "Failed to load keywords");
    return result.keywords;
}

export function createKeyword(name: string): Promise<KeywordDto> {
    return request(api.POST("/keywords", { body: { name } }), "Failed to add keyword");
}

export async function deleteKeyword(id: number): Promise<void> {
    await request(api.DELETE("/keywords/{id}", { params: { path: { id } } }), "Failed to delete keyword");
}

export async function renameKeyword(input: { id: number; name: string }): Promise<void> {
    await request(
        api.PATCH("/keywords/{id}", { params: { path: { id: input.id } }, body: { name: input.name } }),
        "Failed to rename keyword",
    );
}
