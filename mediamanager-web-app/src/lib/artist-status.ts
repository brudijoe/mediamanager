import type { ArtistDto } from "@/api/artists";

export type ArtistStatus = ArtistDto["status"];

/** The statuses in the order the artist dialogs show them. */
export const ARTIST_STATUS_ITEMS: { label: string; value: ArtistStatus }[] = [
  { label: "Active", value: "active" },
  { label: "Disbanded", value: "disbanded" },
];
