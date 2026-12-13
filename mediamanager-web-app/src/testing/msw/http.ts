import { createOpenApiHttp } from "openapi-msw";
import type { paths } from "@/api/generated/openapi";

/**
 * MSW's `http`, typed with openapi.yaml. A handler with a path, request body,
 * status code, or response body that the API does not define fails the type
 * check, so the fake backend cannot drift away from the real one.
 *
 * Paths are written as in openapi.yaml (`/albums/{id}`); the app calls them
 * with the `/api` prefix that Vite and nginx strip.
 */
export const http = createOpenApiHttp<paths>({ baseUrl: "/api" });
