import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { MAX_SERIES_NAME_LENGTH } from './subscription-rules.js';

/**
 * Validates the JSON body of a route. Invalid input is answered with
 * `{ error: message }` and 400, the same shape as every other API error,
 * so the frontend can show the message as it is.
 */
export function jsonBody<T extends z.ZodType>(schema: T, message: string) {
    return zValidator('json', schema, (result, context) => {
        if (!result.success) {
            return context.json({ error: message }, 400);
        }
    });
}

// Longer than any real YouTube link. Checked before a link is parsed, so a huge
// string never reaches the URL parser or a regex.
export const MAX_URL_LENGTH = 2048;

// z.int() only accepts safe integers, so no id can lose precision.
export const databaseId = z.int().positive();

// Path parameters arrive as text, so "12" becomes 12; "abc", "0" or "1.5" fail.
const idInPath = z.coerce.number().pipe(databaseId);

/**
 * Validates the ids in the path, e.g. `idParams(['id'], 'Video not found.')` for `/videos/:id`.
 * An id that is no whole positive number cannot exist, so it is answered like an unknown
 * one: 404 with `{ error: message }`. Read the ids with `context.req.valid('param')`.
 */
export function idParams<const Name extends string>(names: Name[], message: string) {
    const shape = Object.fromEntries(names.map((name) => [name, idInPath])) as Record<Name, typeof idInPath>;
    return zValidator('param', z.object(shape), (result, context) => {
        if (!result.success) {
            return context.json({ error: message }, 404);
        }
    });
}

/**
 * A calendar date like "2026-12-31", as the date columns store it. It knows the length of each
 * month and leap years, so "2026-02-30" is no date.
 */
export const dateOnly = z.iso.date();

// A text in the title that names a series (ADR 0053).
export const seriesName = z.string().trim().min(1).max(MAX_SERIES_NAME_LENGTH);

// Upper bound of a PostgreSQL integer column.
export const positionSeconds = z.int().min(0).max(2_147_483_647);
