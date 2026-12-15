import { HttpResponse, http } from "msw";

// A real 1×1 PNG, so the browser can decode it and the avatar shows the picture.
const pngBytes = Uint8Array.from(
    atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNoaGgAAAMEAYFL09IQAAAAAElFTkSuQmCC"),
    (character) => character.charCodeAt(0),
);

/**
 * Serves every stored member or channel picture (`/api/images/…`) as the same small PNG.
 * Plain MSW instead of the typed `http`: openapi.yaml describes the body as a binary
 * string, which the typed helper cannot answer with bytes.
 */
export const storedImagesHandler = http.get("/api/images/:kind/:file", () =>
    new HttpResponse(pngBytes, { headers: { "Content-Type": "image/png" } }));
