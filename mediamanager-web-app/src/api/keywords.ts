import { ApiError } from "@/api/api-error";
import type { components } from "@/api/generated/openapi";

export type KeywordDto = components["schemas"]["Keyword"];
type KeywordListDto = components["schemas"]["KeywordList"];

// The backend sends a readable message for these, e.g. "The keyword "sad" already exists."
async function throwApiError(response: Response, fallback: string): Promise<never> {
    if ([400, 404, 409, 503].includes(response.status)) {
        const result = await response.json() as { error: string };
        throw new ApiError(result.error, response.status);
    }
    throw new ApiError(`${fallback} (${response.status})`, response.status);
}

export async function fetchKeywords(): Promise<KeywordDto[]> {
    const response = await fetch("/api/keywords");
    if (!response.ok) {
        await throwApiError(response, "Failed to load keywords");
    }
    const result = await response.json() as KeywordListDto;
    return result.keywords;
}

export async function createKeyword(name: string): Promise<KeywordDto> {
    const response = await fetch("/api/keywords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
    });
    if (!response.ok) {
        await throwApiError(response, "Failed to add keyword");
    }
    return response.json() as Promise<KeywordDto>;
}

export async function deleteKeyword(id: number): Promise<void> {
    const response = await fetch(`/api/keywords/${id}`, { method: "DELETE" });
    if (!response.ok) {
        await throwApiError(response, "Failed to delete keyword");
    }
}

export async function renameKeyword(input: { id: number; name: string }): Promise<void> {
    const response = await fetch(`/api/keywords/${input.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: input.name }),
    });
    if (!response.ok) {
        await throwApiError(response, "Failed to rename keyword");
    }
}

