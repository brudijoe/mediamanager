import { useOutletContext } from "react-router";
import { Card } from "@/components/ui/card";
import type { ArtistWithMembersDto } from "@/api/artists";

/**
 * Artist Music Page.
 * Shows all "listened" music for this artist, organized by year.
 * This is a placeholder for future implementation.
 */
export function ArtistMusicPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();

    if (!artist) {
        return <div>Artist not found</div>;
    }

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold mb-2">Music</h2>
                <p className="text-muted-foreground mb-4">
                    Browse {artist.name}'s music organized by year
                </p>
            </div>

            <Card className="p-8 text-center">
                <p className="text-muted-foreground">
                    Music management coming soon...
                </p>
            </Card>
        </div>
    );
}
