import { useParams, Outlet, useLocation, useMatch, useNavigate } from "react-router";
import { CircleAlert, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { useArtists } from "@/hooks/useArtists";
import { slugify } from "@/lib/slug";
import type { ArtistDto } from "@/api/artists";
import { DialogArtist } from "../dialog-artist";

/**
 * Layout component for artist detail pages.
 * Uses slug-based routing (e.g., /artists/tripleS instead of /artists/1)
 */
export function ArtistDetailLayout() {
    const { artistSlug } = useParams<{ artistSlug: string }>();
    const { data: artists = [], isPending, isError } = useArtists();
    const location = useLocation();
    const navigate = useNavigate();
    // Member, keyword and album pages show their own header instead of the artist's.
    const isMemberPage = useMatch("/artists/:artistSlug/members/:memberSlug") !== null;
    const isKeywordPage = useMatch("/artists/:artistSlug/keywords/:keyword") !== null;
    const isAlbumPage = useMatch("/artists/:artistSlug/music/:year/:albumId") !== null;

    if (isPending) {
        return <p role="status">Loading artists…</p>;
    }

    if (isError) {
        return <p role="alert">Artists could not be loaded.</p>;
    }

    // Slugify the URL part too, so "/artists/tripleS" still finds the artist.
    const artist = artists.find((a) => slugify(a.name) === slugify(artistSlug ?? ""));

    if (!artist) {
        return <EmptyState icon={CircleAlert} title="Artist not found" />;
    }

    // The URL is built from the name, so a rename would otherwise lead to "Artist not found".
    function followRenamedArtist(saved: ArtistDto) {
        const segments = location.pathname.split("/");
        segments[2] = encodeURIComponent(slugify(saved.name)); // ["", "artists", slug, ...rest]
        navigate(segments.join("/"), { replace: true });
    }

    return (
        <div className="space-y-6">
            {!isMemberPage && !isKeywordPage && !isAlbumPage && (
                <PageHeader
                    title={artist.name}
                    description={artist.genre}
                    action={
                        <DialogArtist
                            artist={artist}
                            onSaved={followRenamedArtist}
                            trigger={
                                <Button size="sm">
                                    <Pencil aria-hidden="true" />
                                    Edit artist
                                </Button>
                            }
                        />
                    }
                />
            )}

            {/* Nested route outlet for sub-pages */}
            <Outlet context={artist} />
        </div>
    );
}
