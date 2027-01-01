type Artist = { id: number; name: string; debutDate: string | null };
type MemberWithGroups = { name: string; otherGroups: Array<{ artistId: number }> };

export type RelatedArtist = {
    artistId: number;
    /** The artist's own members who are also in the related artist. */
    sharedMemberNames: string[];
};

/** Oldest debut first, unknown dates last, ties by name. */
function compareByDebut(first: Artist, second: Artist): number {
    if (first.debutDate === second.debutDate) {
        return first.name.localeCompare(second.name);
    }
    if (first.debutDate === null) {
        return 1;
    }
    if (second.debutDate === null) {
        return -1;
    }
    return first.debutDate.localeCompare(second.debutDate);
}

/** Artists that share at least one member (the same idol), e.g. ARTMS, Loossemble and CHUU for LOONA. */
export function findRelatedArtists(members: MemberWithGroups[], allArtists: Artist[]): RelatedArtist[] {
    return [...allArtists]
        .sort(compareByDebut)
        .map((artist) => ({
            artistId: artist.id,
            sharedMemberNames: members
                .filter((member) => member.otherGroups.some((group) => group.artistId === artist.id))
                .map((member) => member.name),
        }))
        .filter((related) => related.sharedMemberNames.length > 0);
}
