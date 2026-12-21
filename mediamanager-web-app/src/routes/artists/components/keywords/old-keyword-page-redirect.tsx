import { Navigate, useOutletContext, useParams } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { artistSearchPath } from "@/lib/slug";

/**
 * "/artists/:artist/keywords/:keyword" was a page of its own; the search of the videos page
 * finds the same now, so old links and bookmarks go there.
 */
export function OldKeywordPageRedirect() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { keyword = "" } = useParams<{ keyword: string }>();
    return <Navigate to={artistSearchPath(artist.name, "videos", keyword)} replace />;
}
