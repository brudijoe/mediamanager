/** Name of a year of seen videos; "Earlier" holds those seen before the date was saved (ADR 0033). */
export function periodLabel(year: string | null): string {
    return year ?? "Earlier";
}
