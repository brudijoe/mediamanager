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

/**
 * The video, album, channel or artist is saved already (409). `existingId` is the saved one,
 * so the app can lead there instead of ending in an error.
 */
export class AlreadyAddedError extends ApiError {
    readonly existingId: number;

    constructor(message: string, existingId: number) {
        super(message, 409);
        this.name = "AlreadyAddedError";
        this.existingId = existingId;
    }
}

// The backend answers with 503 when the database cannot be reached.
export function isDatabaseUnavailable(error: unknown): boolean {
    return error instanceof ApiError && error.status === 503;
}
