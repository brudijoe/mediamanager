import { useOutletContext } from "react-router";
import { Construction } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { EmptyState } from "@/components/common/empty-state";

/**
 * Artist Music Page.
 * Shows all "listened" music for this artist, organized by year.
 * This is a placeholder for future implementation.
 */
export function ArtistMusicPage() {
    // ArtistDetailLayout already handles a missing artist, so `artist` is always set here.
    const artist = useOutletContext<ArtistWithMembersDto>();

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold mb-2">Music</h2>
                <p className="text-muted-foreground mb-4">
                    Browse {artist.name}'s music organized by year
                </p>
            </div>

            <EmptyState icon={Construction} title="Music management coming soon..." />
        </div>
    );
}
