import { useParams, useOutletContext, Link } from "react-router";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useLinks } from "@/hooks/useLinks";
import type { ArtistWithMembersDto } from "@/api/artists";

/**
 * Videos for a specific year page.
 * Shows all videos for an artist in a given year.
 */
export function YearVideosPage() {
    const { artistId, year } = useParams<{ artistId: string; year: string }>();
    const { artist } = useOutletContext<{ artist: ArtistWithMembersDto }>();
    const { data: links = [] } = useLinks();

    if (!artistId || !year) {
        return <div className="text-center py-8">Invalid artist ID or year</div>;
    }

    const artistIdNum = Number(artistId);
    const yearNum = Number(year);

    // Filter videos for this artist and year
    const videosInYear = links.filter((link) => {
        if (link.artistId !== artistIdNum) return false;
        const linkYear = new Date(link.updatedAt).getFullYear();
        return linkYear === yearNum;
    });

    // Sort by date descending
    videosInYear.sort((a, b) => {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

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
                                to={`/artists/${artistIdNum}/videos_by_year/${yearNum}/${link.id}`}
                                className="group cursor-pointer block"
                            >
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1 min-w-0">
                                        <h3 className="font-semibold group-hover:text-blue-600 transition-colors line-clamp-2">
                                            {link.title || "Untitled Video"}
                                        </h3>
                                        <p className="text-sm text-muted-foreground mt-1">
                                            {link.channelName && `${link.channelName} • `}
                                            {new Date(link.updatedAt).toLocaleDateString()}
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
