import { isStillImported, makeAlbum } from "@/testing/album-fixtures";
import type { AlbumDto, ReleaseDto } from "@/types/types";
import { http } from "./http";

/**
 * A fake albums backend that remembers changes, like the real one: after
 * adding, deleting, or changing an album, the next `GET /albums` returns the
 * new list. Tests add `backend.handlers` to the worker and can check
 * `backend.albums` to see what was saved.
 */
export function createAlbumBackend(initialAlbums: AlbumDto[]) {
    let albums = [...initialAlbums];

    function replaceAlbum(id: number, change: (album: AlbumDto) => AlbumDto) {
        albums = albums.map((album) => (album.id === id ? change(album) : album));
    }

    const handlers = [
        http.get("/albums", ({ response }) => response(200).json({ albums })),

        http.post("/albums", async ({ request, response }) => {
            const input = await request.json();
            const album = makeAlbum({
                id: Math.max(0, ...albums.map((item) => item.id)) + 1,
                artistId: input.artistId ?? null,
                youtubeBrowseId: input.browseId ?? "MPREb_added",
                status: "to-listen",
            });
            albums = [...albums, album];
            return response(201).json(album);
        }),

        http.patch("/albums/{id}", async ({ params, request, response }) => {
            const id = Number(params.id);
            const album = albums.find((item) => item.id === id);
            if (!album) {
                return response(404).json({ error: "Album not found" });
            }

            const changes = await request.json();
            const updated = { ...album, ...changes };
            updated.matchedArtistId = updated.artistId ?? album.matchedArtistId;
            // Like the backend: the year follows a new exact date.
            if (changes.releaseDate) {
                updated.releaseYear = Number(changes.releaseDate.slice(0, 4));
            }
            replaceAlbum(id, () => updated);
            return response(200).json(updated);
        }),

        http.delete("/albums/{id}", ({ params, response }) => {
            albums = albums.filter((album) => album.id !== Number(params.id));
            return response(204).empty();
        }),

        http.patch("/albums/{id}/tracks/{trackId}", async ({ params, request, response }) => {
            const { rating, skipped = false } = await request.json();
            const trackId = Number(params.trackId);
            replaceAlbum(Number(params.id), (album) => ({
                ...album,
                tracks: album.tracks.map((track) => (track.id === trackId ? { ...track, rating, skipped, isImported: isStillImported({ ...track, rating, skipped }) } : track)),
            }));
            const track = albums.flatMap((album) => album.tracks).find((item) => item.id === trackId);
            if (!track) {
                return response(404).json({ error: "Song not found" });
            }
            return response(200).json(track);
        }),

        http.delete("/albums/{id}/tracks/{trackId}", ({ params, response }) => {
            replaceAlbum(Number(params.id), (album) => ({
                ...album,
                tracks: album.tracks.filter((track) => track.id !== Number(params.trackId)),
            }));
            return response(204).empty();
        }),
    ];

    return {
        handlers,
        /** The albums as the fake backend has them now. */
        get albums() {
            return albums;
        },
    };
}

/** Answers the YouTube Music discography of an artist. */
export function discographyHandler(releases: ReleaseDto[]) {
    return http.get("/artists/{artistId}/discography", ({ response }) => response(200).json({ releases }));
}
