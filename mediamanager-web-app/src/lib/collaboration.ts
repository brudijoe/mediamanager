import type { ArtistWithMembersDto } from "@/api/artists";

// Shared by the app's details dialog and the extension's overlay. Only members are saved, so the
// artists of a collaboration follow from the chosen members, plus those just added in the form.

type CollaborationInput = {
    artists: ArtistWithMembersDto[];
    /** The video's own artist, which is never a guest. */
    artistId: number | null;
    isCollaboration: boolean;
    addedArtistIds: number[];
    memberIds: number[];
};

/** The other artists in the video, and those that can still be added. */
export function splitCollaborationArtists({ artists, artistId, isCollaboration, addedArtistIds, memberIds }: CollaborationInput) {
    const collaborationArtists: ArtistWithMembersDto[] = [];
    const addableArtists: ArtistWithMembersDto[] = [];
    for (const artist of artists) {
        if (artist.id === artistId) {
            continue;
        }
        const wasAdded = addedArtistIds.includes(artist.id);
        const hasChosenMember = artist.members.some((member) => memberIds.includes(member.id));
        if (isCollaboration && (wasAdded || hasChosenMember)) {
            collaborationArtists.push(artist);
        } else {
            addableArtists.push(artist);
        }
    }
    return { collaborationArtists, addableArtists };
}

/** The chosen members without those of an artist that was removed from the collaboration. */
export function withoutMembersOf(artist: ArtistWithMembersDto, memberIds: number[]): number[] {
    return memberIds.filter((id) => !artist.members.some((member) => member.id === id));
}
