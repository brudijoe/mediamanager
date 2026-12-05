import { useOutletContext, Link } from "react-router";
import { ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useLinks } from "@/hooks/useLinks";
import type { ArtistWithMembersDto } from "@/api/artists";
import { getArtistSlug } from "@/lib/slug";
import { compareYearsNewestFirst, getPublishedYear } from "@/lib/published-year";

/**
 * Videos grouped by year page.
 * Shows all years that have videos for this artist, with video count per year.
 */
export function VideosGroupedByYearPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: links = [] } = useLinks();
    const artistSlug = getArtistSlug(artist.name);

    const videosByYear = new Map<string, typeof links>();

    links
        .filter((link) => link.artistId === artist.id)
        .forEach((link) => {
            const year = getPublishedYear(link.publishedAt);
            if (!videosByYear.has(year)) {
                videosByYear.set(year, []);
            }
            videosByYear.get(year)!.push(link);
        });

    const years = Array.from(videosByYear.keys()).sort(compareYearsNewestFirst);

    return (
        <div className="space-y-6">
            <div className="space-y-1">
                <h2 className="text-xl font-semibold">Videos by Year</h2>
                <p className="text-sm text-muted-foreground">
                    Browse {artist.name}'s videos organized by year
                </p>
            </div>

            {years.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {years.map((year) => {
                        const videoCount = videosByYear.get(year)?.length ?? 0;
                        return (
                            <Card key={year} className="p-0">
                                {/* The whole card is the link, so there is no extra button inside it. */}
                                <Link
                                    to={`/artists/${artistSlug}/videos_by_year/${encodeURIComponent(year)}`}
                                    className="flex items-center justify-between gap-4 rounded-xl p-4 transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                                >
                                    <span className="space-y-1">
                                        <span className="block text-lg font-semibold">{year}</span>
                                        <span className="block text-sm text-muted-foreground">
                                            {videoCount} {videoCount === 1 ? "video" : "videos"}
                                        </span>
                                    </span>
                                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                                </Link>
                            </Card>
                        );
                    })}
                </div>
            ) : (
                <p className="rounded-xl border p-4 text-sm text-muted-foreground">
                    No videos found for {artist.name}
                </p>
            )}
        </div>
    );
}
