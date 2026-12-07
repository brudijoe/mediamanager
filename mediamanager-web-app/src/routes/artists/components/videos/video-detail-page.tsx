import { useParams, Link, useOutletContext } from "react-router";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useLinks } from "@/hooks/useLinks";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronUp, CircleAlert } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import type { ArtistWithMembersDto } from "@/api/artists";
import { artistPath } from "@/lib/slug";

/**
 * Video detail page - shows a single video and its highlights.
 * This is for /artists/:artistSlug/videos/:year/:videoId
 */
export function VideoDetailPage() {
    const { year, videoId } = useParams<{
        year: string;
        videoId: string;
    }>();
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: links = [] } = useLinks();
    const artistUrl = artistPath(artist.name);

    const [expandedHighlights, setExpandedHighlights] = useState(false);

    if (!year || !videoId) {
        return <EmptyState icon={CircleAlert} title="Invalid parameters" />;
    }

    const video = links.find((l) => l.id === Number(videoId));

    if (!video) {
        return <EmptyState icon={CircleAlert} title="Video not found" />;
    }

    const highlights = video.highlights || [];

    return (
        <div className="space-y-6">
            {/* Video Details */}
            <Card className="p-6">
                <div className="space-y-4">
                    <div>
                        <h2 className="text-2xl font-bold">{video.title || "Untitled"}</h2>
                        {video.channelName && (
                            <p className="text-muted-foreground">{video.channelName}</p>
                        )}
                    </div>

                    {video.description && (
                        <div className="text-sm text-muted-foreground">
                            <p>{video.description}</p>
                        </div>
                    )}

                    <div className="text-sm text-muted-foreground space-y-1">
                        <p>Added: {new Date(video.updatedAt).toLocaleDateString()}</p>
                        {video.durationSeconds && (
                            <p>Duration: {Math.round(video.durationSeconds / 60)} minutes</p>
                        )}
                    </div>

                    <div className="text-sm text-muted-foreground">
                        <a
                            href={video.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline"
                        >
                            Watch on YouTube →
                        </a>
                    </div>
                </div>
            </Card>

            {/* Highlights Section */}
            <Card className="p-4">
                <Collapsible open={expandedHighlights} onOpenChange={setExpandedHighlights}>
                    {/* The trigger already renders a <button>, so the Button is passed via render. */}
                    <CollapsibleTrigger
                        render={
                            <Button variant="ghost" className="h-auto p-0 font-semibold w-full justify-start" />
                        }
                    >
                        <span className="text-lg">Highlights ({highlights.length})</span>
                        {expandedHighlights ? (
                            <ChevronUp className="ml-2 h-4 w-4" />
                        ) : (
                            <ChevronDown className="ml-2 h-4 w-4" />
                        )}
                    </CollapsibleTrigger>

                    <CollapsibleContent className="pt-4 space-y-3">
                        {highlights.length > 0 ? (
                            highlights.map((highlight) => (
                                <Link
                                    key={highlight.id}
                                    to={`${artistUrl}/videos/${encodeURIComponent(year)}/${videoId}/highlights/${highlight.id}`}
                                    className="block"
                                >
                                    <Card className="p-3 bg-muted/50 hover:bg-muted transition-colors cursor-pointer">
                                        <div className="space-y-2">
                                            <p className="font-medium text-sm">
                                                {highlight.description || "Highlight"}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                Position: {highlight.positionSeconds}s
                                            </p>
                                            {highlight.members && highlight.members.length > 0 && (
                                                <div className="flex flex-wrap gap-1 pt-2">
                                                    {highlight.members.map((member) => (
                                                        <span
                                                            key={member.id}
                                                            className="text-xs bg-primary/10 text-primary rounded px-2 py-1"
                                                        >
                                                            {member.name}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                            {highlight.keywords && highlight.keywords.length > 0 && (
                                                <div className="flex flex-wrap gap-1 pt-2">
                                                    {highlight.keywords.map((keyword) => (
                                                        <span
                                                            key={keyword}
                                                            className="text-xs bg-secondary/50 text-secondary-foreground rounded px-2 py-1"
                                                        >
                                                            {keyword}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </Card>
                                </Link>
                            ))
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                No highlights yet.
                            </p>
                        )}
                    </CollapsibleContent>
                </Collapsible>
            </Card>

            {/* Navigation hint */}
            <div className="text-sm text-muted-foreground pt-4 border-t">
                Use the Artists page to manage highlights and video details
            </div>
        </div>
    );
}
