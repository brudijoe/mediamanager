// The extension talks to the same API as the web app, so it uses the same generated types.
import type { components } from "@/api/generated/openapi";

type Schemas = components["schemas"];

export type Video = Schemas["Video"];
export type Artist = Schemas["ArtistWithMembers"];
export type Member = Schemas["MemberWithGroups"];
export type Keyword = Schemas["Keyword"];
export type HighlightInput = Schemas["HighlightInput"];
export type VideoHighlight = Schemas["VideoHighlight"];
export type VideoDetailsInput = Schemas["VideoDetailsInput"];
