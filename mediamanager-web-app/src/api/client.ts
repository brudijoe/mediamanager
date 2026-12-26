import createClient from "openapi-fetch";
import { AlreadyAddedError, ApiError } from "@/api/api-error";
import type { paths } from "@/api/generated/openapi";

/**
 * The typed client for the backend: paths, bodies and answers come from openapi.yaml, so a
 * call that does not match the API fails the type check. Vite and nginx strip the `/api`.
 */
export const api = createClient<paths>({ baseUrl: "/api" });

/** For GET /health, which is served without the `/api` prefix. */
export const rootApi = createClient<paths>();

/**
 * The error for a failed answer. The backend sends `{ error: "…" }`, so its message is shown;
 * for a duplicate (409) also the saved item's id, so the app can lead there. Without a message,
 * e.g. an empty answer, the fallback names what failed and the status.
 */
export function toApiError(body: unknown, status: number, fallback: string): ApiError {
    if (typeof body === "object" && body !== null && "error" in body && typeof body.error === "string") {
        const existingId = savedId(body);
        if (status === 409 && existingId !== undefined) {
            return new AlreadyAddedError(body.error, existingId);
        }
        return new ApiError(body.error, status);
    }
    return new ApiError(`${fallback} (${status})`, status);
}

// The backend names the saved item by its kind: videoId, albumId, channelId or artistId.
function savedId(body: object): number | undefined {
    for (const key of ["videoId", "albumId", "channelId", "artistId"]) {
        const value: unknown = (body as Record<string, unknown>)[key];
        if (typeof value === "number") {
            return value;
        }
    }
    return undefined;
}

type ApiResult<Data> = { data?: Data; error?: unknown; response: Response };

/** The data of a successful answer; for a failed one it throws an ApiError. */
export function unwrap<Data>({ data, error, response }: ApiResult<Data>, fallback: string): Data {
    if (!response.ok) {
        throw toApiError(error, response.status, fallback);
    }
    // Only an empty answer (204) has no data; its type is then `undefined` too.
    return data as Data;
}

/**
 * Waits for a call of `api` and returns its data, or throws an ApiError. A network failure
 * (backend not running) stays a TypeError, so the retry rule can tell the two apart.
 */
export async function request<Data>(call: Promise<ApiResult<Data>>, fallback: string): Promise<Data> {
    return unwrap(await call, fallback);
}
