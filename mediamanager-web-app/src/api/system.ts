import { api, request } from "@/api/client";
import type { components } from "@/api/generated/openapi";

export type SystemInfoDto = components["schemas"]["SystemInfo"];

export function fetchSystem(): Promise<SystemInfoDto> {
    return request(api.GET("/system"), "Failed to load the system facts");
}
