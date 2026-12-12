import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { isDateOnly } from './youtube.js';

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

// z.int() only accepts safe integers, so no id can lose precision.
export const databaseId = z.int().positive();

/** A calendar date like "2026-12-31", as the date columns store it. */
export const dateOnly = z.string().refine(isDateOnly);

// Upper bound of a PostgreSQL integer column.
export const positionSeconds = z.int().min(0).max(2_147_483_647);
