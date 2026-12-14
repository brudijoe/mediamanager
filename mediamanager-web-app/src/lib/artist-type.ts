import type { ArtistDto } from "@/api/artists";

export type ArtistType = ArtistDto["type"];

/** The artist types in the order the edit dialog and the filters show them. */
export const ARTIST_TYPE_ITEMS: { label: string; value: ArtistType }[] = [
  { label: "Group", value: "group" },
  { label: "Band", value: "band" },
  { label: "Solo", value: "solo" },
];
