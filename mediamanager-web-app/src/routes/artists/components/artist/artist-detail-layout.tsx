import { useParams, Outlet } from "react-router";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useArtists } from "@/hooks/useArtists";

/**
 * Layout component for artist detail pages.
 * Displays artist info at the top and renders nested route outlets below.
 */
export function ArtistDetailLayout() {
    const { artistId } = useParams<{ artistId: string }>();
    const { data: artists = [] } = useArtists();

    const artist = artists.find((a) => a.id === Number(artistId));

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
            <Outlet context={{ artist }} />
        </div>
    );
}
