import { format, formatDistanceStrict, parse } from "date-fns";

// Dates from the backend have no time ("2026-06-01"). They are read as local midnight and
// written back in local time, so the day stays the same in every time zone.

/** "2026-11-25" → a Date at local midnight, which is what the calendar compares days with. */
export function parseIsoDate(isoDate: string): Date {
    return parse(isoDate, "yyyy-MM-dd", new Date());
}

/** "2026-11-25" → "25.11.2026" */
export function formatGermanDate(isoDate: string): string {
    return format(parseIsoDate(isoDate), "dd.MM.yyyy");
}

/** A point in time from the backend ("2026-12-25T19:30:00.000Z") → "25.12.2026, 20:30" in local time. */
export function formatGermanDateTime(timestamp: string): string {
    return format(new Date(timestamp), "dd.MM.yyyy, HH:mm");
}

/** Like formatGermanDateTime, but only the day: "25.12.2026". */
export function formatGermanDay(timestamp: string): string {
    return format(new Date(timestamp), "dd.MM.yyyy");
}

/** A local Date → "2026-11-25". toISOString() would use UTC and could shift the day. */
export function toIsoDate(date: Date): string {
    return format(date, "yyyy-MM-dd");
}

/** "30 seconds ago", "3 hours ago", "2 days ago": whole units, rounded down, so "2 days" means at least 48 hours. */
export function formatAge(date: Date, now: Date): string {
    return formatDistanceStrict(date, now, { addSuffix: true, roundingMethod: "floor" });
}
