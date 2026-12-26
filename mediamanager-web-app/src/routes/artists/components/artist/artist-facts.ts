import type { ArtistWithMembersDto } from "@/api/artists";
import { contractEndLabel } from "@/lib/contract-end";

/** "24", or "9 · 4 former". Changed on the members page, not in "Edit artist". */
export function memberFact(artist: Pick<ArtistWithMembersDto, "members">): string {
    const formerCount = artist.members.filter((member) => member.status === "former").length;
    if (formerCount > 0) {
        return `${artist.members.length} · ${formerCount} former`;
    }
    return String(artist.members.length);
}

/**
 * How many facts the artist's details page shows: ratings, debut, type, gender and status, plus the
 * members unless it is saved only for its music, and the contract end when it can be estimated. The artist's card names the count.
 */
export function countArtistDetails(artist: ArtistWithMembersDto): number {
    let count = 5;
    if (!artist.isMusicOnly) {
        count += 1;
    }
    if (contractEndLabel(artist) !== null) {
        count += 1;
    }
    return count;
}
