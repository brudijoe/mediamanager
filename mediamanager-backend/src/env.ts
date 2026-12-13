import { z } from 'zod';

// Checks the environment once at startup, so a typo in .env stops the backend
// with a clear message instead of failing later, e.g. on the first database query.
// Optional values with a fallback in the code (NTFY_TOPIC, YOUTUBE_API_KEY) are
// not listed: a missing value is valid for them.

// Plain z.url() would accept "localhost:5173" with "localhost:" as the protocol.
// z.httpUrl() is not used because it requires a dot in the host name, which would
// reject host names on the home network like "http://raspberrypi:5174".
function httpUrl() {
    return z.url({ protocol: /^https?$/, error: 'Must be an http:// or https:// URL.' });
}

const envSchema = z.object({
    DATABASE_URL: z.url({
        protocol: /^postgres(ql)?$/,
        error: 'DATABASE_URL must be a postgres:// or postgresql:// URL.',
    }),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    CORS_ORIGIN: httpUrl().optional(),
    NTFY_SERVER: httpUrl().optional(),
});

type Env = z.infer<typeof envSchema>;

export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
    const result = envSchema.safeParse(source);
    if (!result.success) {
        throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
    }
    return result.data;
}
