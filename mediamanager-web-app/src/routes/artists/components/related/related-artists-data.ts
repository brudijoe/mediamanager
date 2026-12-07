import type { ArtistWithMembersDto } from "@/api/artists";

export type RelatedArtist = {
    artist: ArtistWithMembersDto;
    /** Names of this artist's members who are also in the related artist. */
    sharedMemberNames: string[];
};

/** "2024" from "2024-05-31", or null when the debut date is unknown. */
export function getDebutYear(artist: ArtistWithMembersDto): string | null {
    if (!artist.debutDate) {
        return null;
    }
    return artist.debutDate.slice(0, 4);
}

/**
 * Artists that share at least one member (the same idol) with `artist`,
 * e.g. ARTMS, Loossemble and CHUU for LOONA. Oldest debut first, unknown dates last.
 */
export function getRelatedArtists(artist: ArtistWithMembersDto, allArtists: ArtistWithMembersDto[]): RelatedArtist[] {
    const relatedById = new Map<number, RelatedArtist>();

    for (const member of artist.members) {
        for (const group of member.otherGroups) {
            const relatedArtist = allArtists.find((item) => item.id === group.artistId);
            if (!relatedArtist) {
                continue;
            }

            let related = relatedById.get(group.artistId);
            if (!related) {
                related = { artist: relatedArtist, sharedMemberNames: [] };
                relatedById.set(group.artistId, related);
            }
            related.sharedMemberNames.push(member.name);
        }
    }

    return [...relatedById.values()].sort(compareByDebut);
}

function compareByDebut(a: RelatedArtist, b: RelatedArtist): number {
    const dateA = a.artist.debutDate;
    const dateB = b.artist.debutDate;
    if (dateA && dateB && dateA !== dateB) {
        return dateA.localeCompare(dateB);
    }
    if (dateA && !dateB) {
        return -1;
    }
    if (!dateA && dateB) {
        return 1;
    }
    return a.artist.name.localeCompare(b.artist.name);
}
