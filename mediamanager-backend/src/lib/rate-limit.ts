import type { MiddlewareHandler } from 'hono';

type RateLimitOptions = {
    /** How many requests are allowed within one window. */
    limit: number;
    windowMs: number;
    /** Sent as `{ error }` with 429 when the limit is reached. */
    message: string;
};

/**
 * Allows at most `limit` requests within the last `windowMs` milliseconds.
 *
 * The counter is shared by all callers: the app has one user on the home network,
 * so counting per IP address would only add state without protecting anything more.
 * It lives in memory, which is enough for the single backend process on the Pi.
 */
export function rateLimit({ limit, windowMs, message }: RateLimitOptions): MiddlewareHandler {
    // Start times of the requests in the current window, oldest first.
    let requestTimes: number[] = [];

    return async (context, next) => {
        const now = Date.now();
        requestTimes = requestTimes.filter((time) => now - time < windowMs);

        if (requestTimes.length >= limit) {
            // The oldest request leaves the window first and frees a slot.
            const retryAfterMs = requestTimes[0] + windowMs - now;
            context.header('Retry-After', String(Math.ceil(retryAfterMs / 1000)));
            return context.json({ error: message }, 429);
        }

        requestTimes.push(now);
        await next();
    };
}

/**
 * One budget for every route that calls YouTube, so a bug or a script cannot use up
 * the daily YouTube Data API quota or get the Pi blocked by YouTube. 30 per minute
 * is far above what a person adds or refreshes by hand.
 */
export const youtubeRateLimit = rateLimit({
    limit: 30,
    windowMs: 60_000,
    message: 'Too many requests to YouTube. Please wait a minute and try again.',
});
