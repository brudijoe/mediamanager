import type { ArtistWithMembersDto } from "@/api/artists";
import { formatGermanDate } from "@/lib/format-date";

/** "est. 13.02.2030", or "est. 20.10.2022, likely renewed"; the backend estimates it (ADR 0040, 0044). */
export function contractEndLabel(contractEnd: NonNullable<ArtistWithMembersDto["contractEnd"]>): string {
    const label = `est. ${formatGermanDate(contractEnd.date)}`;
    if (contractEnd.likelyRenewed) {
        return `${label}, likely renewed`;
    }
    return label;
}
