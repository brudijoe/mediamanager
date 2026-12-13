import type { AlbumDto } from "@/types/types";
import { http } from "./http";

/**
 * A fake albums backend that remembers changes: after a delete or a status
 * change, the next `GET /albums` returns the new list, like the real one.
 */
export function albumHandlers(initialAlbums: AlbumDto[]) {
    let albums = [...initialAlbums];

    return [
        http.get("/albums", ({ response }) => response(200).json({ albums })),

        http.patch("/albums/{id}", async ({ params, request, response }) => {
            const id = Number(params.id);
            const album = albums.find((item) => item.id === id);
            if (!album) {
                return response(404).json({ error: "Album not found" });
            }

            const changes = await request.json();
            const updated = { ...album, ...changes };
            albums = albums.map((item) => (item.id === id ? updated : item));
            return response(200).json(updated);
        }),

        http.delete("/albums/{id}", ({ params, response }) => {
            albums = albums.filter((album) => album.id !== Number(params.id));
            return response(204).empty();
        }),
    ];
}
