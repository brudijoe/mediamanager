import { QueryClient, type Query } from "@tanstack/react-query";
import { ApiError } from "@/api/api-error";

const MAX_QUERY_RETRIES = 1;

/**
 * Decides whether a failed query is tried again.
 * TanStack's default retries 3 times with growing delays, so a page showed a
 * skeleton for ~7 seconds before the error. One retry is enough to survive a
 * short hiccup; after that the user sees the error and can try again.
 */
export function shouldRetryQuery(failureCount: number, error: Error): boolean {
    if (failureCount >= MAX_QUERY_RETRIES) {
        return false;
    }

    // A failed fetch (backend not running) throws a TypeError, not an ApiError.
    if (!(error instanceof ApiError)) {
        return true;
    }

    // 4xx means the request itself is wrong; asking again gives the same answer.
    return error.status >= 500;
}

/**
 * A failed query is thrown to the page error boundary (see RootLayout) only
 * when there is nothing to show yet. If older data is cached, the page keeps
 * showing it instead of replacing it with an error.
 */
export function shouldThrowQueryError(_error: Error, query: Query): boolean {
    return query.state.data === undefined;
}

export function createQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            // Mutations keep TanStack's default of no retries, so nothing is saved
            // twice. Their errors stay in the form that sent them.
            queries: {
                retry: shouldRetryQuery,
                throwOnError: shouldThrowQueryError,
            },
        },
    });
}
