/**
 * An error for a failed API response. It keeps the HTTP status, so callers can
 * tell "the request was wrong" (4xx) apart from "the server is down" (5xx).
 */
export class ApiError extends Error {
    readonly status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

// The backend answers with 503 when the database cannot be reached.
export function isDatabaseUnavailable(error: unknown): boolean {
    return error instanceof ApiError && error.status === 503;
}
