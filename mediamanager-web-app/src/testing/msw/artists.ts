import type { ArtistWithMembersDto } from "@/api/artists";
import { http } from "./http";

/** An artist as `GET /artists` returns it: tripleS, unless overridden. */
export function makeArtist(overrides: Partial<ArtistWithMembersDto> = {}): ArtistWithMembersDto {
    return {
        id: 4,
        name: "tripleS",
        genre: "K-Pop",
        gender: "female",
        status: "active",
        debutDate: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        members: [],
        youtubeChannels: [],
        ...overrides,
    };
}

/** Answers the artist list, e.g. for artist selects and the artist pages. */
export function artistsHandler(artists: ArtistWithMembersDto[]) {
    return http.get("/artists", ({ response }) => response(200).json({ artists }));
}
