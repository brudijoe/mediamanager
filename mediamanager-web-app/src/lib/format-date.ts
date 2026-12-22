import { format, parse } from "date-fns";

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

/** A local Date → "2026-11-25". toISOString() would use UTC and could shift the day. */
export function toIsoDate(date: Date): string {
    return format(date, "yyyy-MM-dd");
}
