import { useParams, useOutletContext, Link } from "react-router";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLinks } from "@/hooks/useLinks";
import type { ArtistWithMembersDto } from "@/api/artists";

/**
 * Videos grouped by year page.
 * Shows all years that have videos for this artist, with video count per year.
 */
export function VideosGroupedByYearPage() {
    const { artistId } = useParams<{ artistId: string }>();
    const { artist } = useOutletContext<{ artist: ArtistWithMembersDto }>();
    const { data: links = [] } = useLinks();

    if (!artistId) {
        return <div className="text-center py-8">Invalid artist ID</div>;
    }

    const artistIdNum = Number(artistId);

    // Get all videos for this artist, group by year
    const videosByYear = new Map<number, typeof links>();

    links
        .filter((link) => link.artistId === artistIdNum)
        .forEach((link) => {
            // Parse year from updatedAt timestamp
            const year = new Date(link.updatedAt).getFullYear();
            if (!videosByYear.has(year)) {
                videosByYear.set(year, []);
            }
            videosByYear.get(year)!.push(link);
        });

    // Sort years in descending order
    const years = Array.from(videosByYear.keys()).sort((a, b) => b - a);

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold mb-4">Videos by Year</h2>
                <p className="text-muted-foreground mb-6">
                    Browse {artist.name}'s videos organized by year
                </p>
            </div>

            {years.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {years.map((year) => {
                        const videosInYear = videosByYear.get(year) || [];
                        return (
                            <Card key={year} className="p-4">
                                <Link
                                    to={`/artists/${artistIdNum}/videos_by_year/${year}`}
                                    className="group cursor-pointer"
                                >
                                    <div className="flex flex-col h-full">
                                        <h3 className="text-xl font-semibold mb-2 group-hover:text-blue-600 transition-colors">
                                            {year}
                                        </h3>
                                        <p className="text-sm text-muted-foreground mb-4 flex-grow">
                                            {videosInYear.length} video
                                            {videosInYear.length !== 1 ? "s" : ""}
                                        </p>
                                        <Button variant="outline" size="sm">
                                            View Videos
                                        </Button>
                                    </div>
                                </Link>
                            </Card>
                        );
                    })}
                </div>
            ) : (
                <Card className="p-8 text-center">
                    <p className="text-muted-foreground">
                        No videos found for {artist.name}
                    </p>
                </Card>
            )}
        </div>
    );
}
