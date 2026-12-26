import { addYears, format, isPast, parseISO } from 'date-fns';

// Korea's standard contract for singers allows at most 7 years for the first contract (ADR 0040).
const FIRST_CONTRACT_YEARS = 7;

type ContractEnd = {
    date: string;
    // Still active after the first contract, so there is probably a new one.
    likelyRenewed: boolean;
};

/**
 * When the first contract probably ends: 7 years after the debut, because the real dates are
 * rarely public. Null without a debut date, and for disbanded artists.
 */
export function estimateContractEnd(artist: { status: string; debutDate: string | null }): ContractEnd | null {
    if (artist.status === 'disbanded' || !artist.debutDate) {
        return null;
    }
    const contractEnd = addYears(parseISO(artist.debutDate), FIRST_CONTRACT_YEARS);
    return { date: format(contractEnd, 'yyyy-MM-dd'), likelyRenewed: isPast(contractEnd) };
}
