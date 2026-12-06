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
