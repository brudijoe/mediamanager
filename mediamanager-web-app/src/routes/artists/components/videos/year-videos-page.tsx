import { useParams, useOutletContext, Link } from "react-router";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useLinks } from "@/hooks/useLinks";
import type { ArtistWithMembersDto } from "@/api/artists";
import { getArtistSlug } from "@/lib/slug";
import { getPublishedYear } from "@/lib/published-year";

/**
 * Videos for a specific year page.
 * Shows all videos for an artist in a given year.
 */
export function YearVideosPage() {
    const { year } = useParams<{ year: string }>();
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: links = [] } = useLinks();
    const artistSlug = getArtistSlug(artist.name);

    if (!year) {
        return <div className="text-center py-8">Invalid year</div>;
    }

    const videosInYear = links.filter((link) => {
        if (link.artistId !== artist.id) return false;
        return getPublishedYear(link.publishedAt) === year;
    });

    // Newest first. "YYYY-MM-DD" strings sort correctly as plain text.
    videosInYear.sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));

    const getStatusBadge = (status: string) => {
        switch (status) {
            case "watching":
                return <Badge variant="default">Watching</Badge>;
            case "to-watch":
                return <Badge variant="secondary">To Watch</Badge>;
            case "watched":
                return <Badge variant="outline">Watched</Badge>;
            default:
                return null;
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold mb-2">Videos from {year}</h2>
                <p className="text-muted-foreground mb-6">
                    {videosInYear.length} video{videosInYear.length !== 1 ? "s" : ""} from {artist.name}
                </p>
            </div>

            {videosInYear.length > 0 ? (
                <div className="space-y-3">
                    {videosInYear.map((link) => (
                        <Card key={link.id} className="p-4">
                            <Link
                                to={`/artists/${artistSlug}/videos_by_year/${encodeURIComponent(year)}/${link.id}`}
                                className="group cursor-pointer block"
                            >
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1 min-w-0">
                                        <h3 className="font-semibold group-hover:underline line-clamp-2">
                                            {link.title || "Untitled Video"}
                                        </h3>
                                        <p className="text-sm text-muted-foreground mt-1">
                                            {link.channelName && `${link.channelName} • `}
                                            {/* Add a time so the date is read as local time, not UTC (which can shift the day). */}
                                            {link.publishedAt
                                                ? new Date(`${link.publishedAt}T00:00:00`).toLocaleDateString()
                                                : "Publication date unknown"}
                                        </p>
                                        {link.description && (
                                            <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                                                {link.description}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex-shrink-0">
                                        {getStatusBadge(link.status)}
                                    </div>
                                </div>
                            </Link>
                        </Card>
                    ))}
                </div>
            ) : (
                <Card className="p-8 text-center">
                    <p className="text-muted-foreground">
                        No videos found for {year}
                    </p>
                </Card>
            )}

            {/* Navigation hint */}
            <div className="text-sm text-muted-foreground pt-4 border-t">
                Click on a video to view details and manage highlights
            </div>
        </div>
    );
}
