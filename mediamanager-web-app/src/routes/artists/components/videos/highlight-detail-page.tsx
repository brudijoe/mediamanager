import { useParams, Link, useOutletContext } from "react-router";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLinks } from "@/hooks/useLinks";
import { ChevronLeft } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { getArtistSlug } from "@/lib/slug";

/**
 * Highlight detail page - shows a single highlight with full context.
 * This is for /artists/:artistSlug/videos_by_year/:year/:videoId/highlights/:highlightId
 */
export function HighlightDetailPage() {
    const { year, videoId, highlightId } = useParams<{
        year: string;
        videoId: string;
        highlightId: string;
    }>();
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: links = [] } = useLinks();
    const artistSlug = getArtistSlug(artist.name);

    if (!year || !videoId || !highlightId) {
        return <div className="text-center py-8">Invalid parameters</div>;
    }

    const video = links.find((l) => l.id === Number(videoId));
    const highlight = video?.highlights?.find((h) => h.id === Number(highlightId));

    if (!video) {
        return (
            <Card className="p-8 text-center">
                <p className="text-muted-foreground">Video not found</p>
            </Card>
        );
    }

    if (!highlight) {
        return (
            <Card className="p-8 text-center">
                <p className="text-muted-foreground">Highlight not found</p>
            </Card>
        );
    }

    return (
        <div className="space-y-6">
            {/* Back Navigation */}
            <Link
                to={`/artists/${artistSlug}/videos_by_year/${year}/${videoId}`}
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
                <ChevronLeft className="h-4 w-4" />
                Back to video
            </Link>

            {/* Highlight Details */}
            <Card className="p-6">
                <div className="space-y-6">
                    {/* Video Context */}
                    <div className="pb-6 border-b">
                        <p className="text-xs text-muted-foreground mb-2">Video</p>
                        <h2 className="text-xl font-semibold text-foreground">
                            {video.title}
                        </h2>
                        {video.channelName && (
                            <p className="text-sm text-muted-foreground mt-1">
                                {video.channelName}
                            </p>
                        )}
                    </div>

                    {/* Highlight Main Info */}
                    <div className="space-y-4">
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                                Timestamp
                            </p>
                            <p className="text-lg font-mono bg-muted px-3 py-2 rounded w-fit">
                                {highlight.positionSeconds}s
                                {highlight.positionSeconds >= 60 && (
                                    <span className="text-muted-foreground ml-2">
                                        (~{Math.floor(highlight.positionSeconds / 60)}m)
                                    </span>
                                )}
                            </p>
                        </div>

                        {highlight.description && (
                            <div>
                                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                                    Description
                                </p>
                                <p className="text-sm text-foreground leading-relaxed bg-muted/50 p-3 rounded">
                                    {highlight.description}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Members Featured */}
                    {highlight.members && highlight.members.length > 0 && (
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                                Featured Members
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {highlight.members.map((member) => (
                                    <Link
                                        key={member.id}
                                        to={`/artists/${artistSlug}/members/${member.id}`}
                                        className="inline-flex items-center px-3 py-1 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors text-sm"
                                    >
                                        {member.name}
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Keywords */}
                    {highlight.keywords && highlight.keywords.length > 0 && (
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                                Keywords
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {highlight.keywords.map((keyword) => (
                                    <span
                                        key={keyword}
                                        className="px-3 py-1 rounded-full bg-secondary/50 text-secondary-foreground text-sm"
                                    >
                                        {keyword}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Watch Button */}
                    <div className="pt-4 border-t">
                        <a
                            href={`${video.url}?t=${Math.max(0, highlight.positionSeconds - 5)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <Button className="w-full">
                                Watch from this moment on YouTube
                            </Button>
                        </a>
                    </div>
                </div>
            </Card>

            {/* Related Highlights */}
            {video.highlights && video.highlights.length > 1 && (
                <Card className="p-6">
                    <h3 className="text-lg font-semibold mb-4">Other highlights in this video</h3>
                    <div className="space-y-2">
                        {video.highlights
                            .filter((h) => h.id !== highlight.id)
                            .map((relatedHighlight) => (
                                <Link
                                    key={relatedHighlight.id}
                                    to={`/artists/${artistSlug}/videos_by_year/${year}/${videoId}/highlights/${relatedHighlight.id}`}
                                    className="block p-3 rounded-lg hover:bg-muted transition-colors"
                                >
                                    <div className="text-sm font-medium">
                                        {relatedHighlight.description || `Highlight at ${relatedHighlight.positionSeconds}s`}
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        {relatedHighlight.positionSeconds}s
                                    </p>
                                </Link>
                            ))}
                    </div>
                </Card>
            )}

            {/* Metadata */}
            <div className="text-xs text-muted-foreground">
                <p>Created: {new Date(highlight.createdAt).toLocaleDateString()}</p>
                <p>Updated: {new Date(highlight.updatedAt).toLocaleDateString()}</p>
            </div>
        </div>
    );
}
