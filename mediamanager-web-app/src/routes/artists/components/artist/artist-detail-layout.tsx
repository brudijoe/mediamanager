import { useParams, Outlet } from "react-router";
import { CircleAlert } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { useArtists } from "@/hooks/useArtists";
import { slugify } from "@/lib/slug";

/**
 * Layout component for artist detail pages.
 * Uses slug-based routing (e.g., /artists/tripleS instead of /artists/1)
 */
export function ArtistDetailLayout() {
    const { artistSlug } = useParams<{ artistSlug: string }>();
    const { data: artists = [], isPending } = useArtists();

    if (isPending) {
        return <p role="status">Loading artists…</p>;
    }

    // Slugify the URL part too, so "/artists/tripleS" still finds the artist.
    const artist = artists.find((a) => slugify(a.name) === slugify(artistSlug ?? ""));

    if (!artist) {
        return <EmptyState icon={CircleAlert} title="Artist not found" />;
    }

    // Every page below an artist (the artist itself, a section, a video, …) brings its own breadcrumb.
    return <Outlet context={artist} />;
}
