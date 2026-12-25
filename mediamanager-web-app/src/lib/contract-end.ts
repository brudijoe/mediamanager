import { addYears, isPast } from "date-fns";
import type { ArtistDto } from "@/api/artists";
import { formatGermanDate, parseIsoDate, toIsoDate } from "@/lib/format-date";

/** Korea's standard contract for singers allows at most 7 years for the first contract (ADR 0040). */
const FIRST_CONTRACT_YEARS = 7;

/**
 * When the first contract probably ends, e.g. "est. 13.02.2030": 7 years after the debut, because the
 * real dates are rarely public. Null without a debut date, and for disbanded artists.
 */
export function contractEndLabel({ status, debutDate }: Pick<ArtistDto, "status" | "debutDate">): string | null {
    if (status === "disbanded" || !debutDate) {
        return null;
    }
    const contractEnd = addYears(parseIsoDate(debutDate), FIRST_CONTRACT_YEARS);
    const label = `est. ${formatGermanDate(toIsoDate(contractEnd))}`;
    // Still active after the first contract, so there is probably a new one.
    if (isPast(contractEnd)) {
        return `${label}, likely renewed`;
    }
    return label;
}
