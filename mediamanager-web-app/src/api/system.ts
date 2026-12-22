import { ApiError } from "@/api/api-error";
import type { components } from "@/api/generated/openapi";

export type SystemInfoDto = components["schemas"]["SystemInfo"];

export async function fetchSystem(): Promise<SystemInfoDto> {
    const response = await fetch("/api/system");
    if (response.status === 503) {
        const result = await response.json() as { error: string };
        throw new ApiError(result.error, response.status);
    }
    if (!response.ok) {
        throw new ApiError(`Failed to load the system facts (${response.status})`, response.status);
    }
    return response.json() as Promise<SystemInfoDto>;
}
