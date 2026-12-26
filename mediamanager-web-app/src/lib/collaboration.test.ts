import { describe, expect, it } from "vitest";
import type { ArtistWithMembersDto } from "@/api/artists";
import { splitCollaborationArtists, withoutMembersOf } from "./collaboration";

function artist(id: number, memberIds: number[]) {
    return { id, members: memberIds.map((memberId) => ({ id: memberId })) } as ArtistWithMembersDto;
}

const own = artist(1, [11, 12]);
const withMember = artist(2, [21]);
const added = artist(3, []);
const other = artist(4, [41]);
const artists = [own, withMember, added, other];

describe("splitCollaborationArtists", () => {
    it("lists the artists of chosen members and those just added, and offers the rest", () => {
        const result = splitCollaborationArtists({ artists, artistId: 1, isCollaboration: true, addedArtistIds: [3], memberIds: [11, 21] });

        expect(result).toEqual({ collaborationArtists: [withMember, added], addableArtists: [other] });
    });

    it("has no other artists while the video is no collaboration", () => {
        const result = splitCollaborationArtists({ artists, artistId: 1, isCollaboration: false, addedArtistIds: [3], memberIds: [21] });

        expect(result.collaborationArtists).toEqual([]);
    });
});

describe("withoutMembersOf", () => {
    it("takes out only the members of the removed artist", () => {
        expect(withoutMembersOf(withMember, [11, 21])).toEqual([11]);
    });
});
