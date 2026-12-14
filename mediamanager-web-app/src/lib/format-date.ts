const germanDateFormat = new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    // Dates from the backend have no time; UTC keeps "2026-06-01" on the 1st in every time zone.
    timeZone: "UTC",
});

/** "2026-11-25" → "25.11.2026" */
export function formatGermanDate(isoDate: string): string {
    return germanDateFormat.format(new Date(`${isoDate}T00:00:00Z`));
}

/** "2026-11-25" → a Date at local midnight, which is what the calendar compares days with. */
export function parseIsoDate(isoDate: string): Date {
    const [year, month, day] = isoDate.split("-").map(Number);
    return new Date(year, month - 1, day);
}

/** A local Date → "2026-11-25". toISOString() would use UTC and could shift the day. */
export function toIsoDate(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
}
