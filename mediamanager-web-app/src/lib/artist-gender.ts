import type { ArtistInput } from "@/api/artists";

export type ArtistGender = NonNullable<ArtistInput["gender"]>;

/** The genders in the order the edit dialog and the filters show them. */
export const ARTIST_GENDER_ITEMS: { label: string; value: ArtistGender }[] = [
  { label: "Female", value: "female" },
  { label: "Male", value: "male" },
  { label: "Mixed", value: "mixed" },
];
