import { useParams, Outlet, useLocation, useMatch, useNavigate } from "react-router";
import { CircleAlert, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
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
    const { data: artists = [], isPending } = useArtists();
    const location = useLocation();
    const navigate = useNavigate();
    // Member, keyword and album pages show their own breadcrumb instead of the artist's.
    const isMemberPage = useMatch("/artists/:artistSlug/members/:memberSlug") !== null;
    const isKeywordPage = useMatch("/artists/:artistSlug/keywords/:keyword") !== null;
    const isAlbumPage = useMatch("/artists/:artistSlug/music/:year/:albumId") !== null;

    if (isPending) {
        return <p role="status">Loading artists…</p>;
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
        // Keep the search too, so the open tab and its filters stay as they were.
        navigate(segments.join("/") + location.search, { replace: true });
    }

    return (
        <div className="space-y-6">
            {!isMemberPage && !isKeywordPage && !isAlbumPage && (
                // One wrapper, so space-y-6 adds no gap above the breadcrumb for the hidden title.
                <div>
                    {/* The breadcrumb shows the name, so a large title would only push the tabs down. */}
                    <h1 className="sr-only">{artist.name}</h1>
                    <DetailBreadcrumb
                        parents={[{ label: "Artists", to: "/artists" }]}
                        current={artist.name}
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
                </div>
            )}

            {/* Nested route outlet for sub-pages */}
            <Outlet context={artist} />
        </div>
    );
}
