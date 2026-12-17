import { useOutletContext, useParams } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { slugify } from "@/lib/slug";

/** The artist and the member the URL names, e.g. ChaeWon in "/artists/triples/members/chaewon". */
export function useRouteMember() {
    const { memberSlug = "" } = useParams<{ memberSlug: string }>();
    // ArtistDetailLayout already handles a missing artist, so `artist` is always set here.
    const artist = useOutletContext<ArtistWithMembersDto>();
    // Member names are unique per artist, so the slug identifies the member.
    const member = artist.members.find((m) => slugify(m.name) === slugify(memberSlug));
    return { artist, member };
}
