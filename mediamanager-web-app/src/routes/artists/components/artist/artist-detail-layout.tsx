import { useParams, Outlet } from "react-router";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useArtists } from "@/hooks/useArtists";
import { getArtistSlug } from "@/lib/slug";

/**
 * Layout component for artist detail pages.
 * Uses slug-based routing (e.g., /artists/tripleS instead of /artists/1)
 */
export function ArtistDetailLayout() {
    const { artistSlug } = useParams<{ artistSlug: string }>();
    const { data: artists = [], isPending, isError } = useArtists();

    if (isPending) {
        return <p role="status">Loading artists…</p>;
    }

    if (isError) {
        return <p role="alert">Artists could not be loaded.</p>;
    }

    // Find artist by matching slug with their name
    const artist = artists.find((a) => getArtistSlug(a.name) === artistSlug?.toLowerCase());

    if (!artist) {
        return (
            <div className="space-y-6">
                <Button variant="ghost" onClick={() => window.history.back()}>
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Back
                </Button>
                <div className="text-center py-8">
                    <p className="text-muted-foreground">Artist not found</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Back button and artist header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" onClick={() => window.history.back()}>
                        <ArrowLeft className="h-4 w-4 mr-2" />
                        Back to Artists
                    </Button>
                    <div>
                        <h1 className="text-3xl font-bold">{artist.name}</h1>
                        {artist.genre && <p className="text-muted-foreground">{artist.genre}</p>}
                    </div>
                </div>
            </div>

            {/* Nested route outlet for sub-pages */}
            <Outlet context={artist} />
        </div>
    );
}
