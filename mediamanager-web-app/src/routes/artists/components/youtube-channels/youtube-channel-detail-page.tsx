import { useParams, useOutletContext } from "react-router";
import { Card } from "@/components/ui/card";
import { useLinks } from "@/hooks/useLinks";
import type { ArtistWithMembersDto } from "@/api/artists";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";

/**
 * YouTube channel detail page - shows a single YouTube channel and its videos.
 * This is for /artists/:artistId/youtube_channels/:channelId
 */
export function YouTubeChannelDetailPage() {
    const { artistId, channelId } = useParams<{
        artistId: string;
        channelId: string;
    }>();
    const { artist } = useOutletContext<{ artist: ArtistWithMembersDto }>();
    const { data: links = [] } = useLinks();

    const [expandedYears, setExpandedYears] = useState<Record<number, boolean>>({});

    if (!artistId || !channelId) {
        return <div className="text-center py-8">Invalid parameters</div>;
    }

    const channel = artist.youtubeChannels?.find(
        (c) => c.id === Number(channelId)
    );

    if (!channel) {
        return (
            <Card className="p-8 text-center">
                <p className="text-muted-foreground">YouTube channel not found</p>
            </Card>
        );
    }

    // Find all videos from this channel
    const channelVideos = links.filter((link) => link.channelName === channel.name);

    // Group videos by year
    const videosByYear = new Map<number, typeof links>();
    channelVideos.forEach((video) => {
        const year = new Date(video.updatedAt).getFullYear();
        if (!videosByYear.has(year)) {
            videosByYear.set(year, []);
        }
        videosByYear.get(year)!.push(video);
    });

    const sortedYears = Array.from(videosByYear.keys()).sort((a, b) => b - a);

    return (
        <div className="space-y-6">
            {/* Channel Details */}
            <Card className="p-6">
                <div className="space-y-4">
                    <div>
                        <h2 className="text-2xl font-bold">{channel.name}</h2>
                    </div>

                    <div className="text-sm text-muted-foreground space-y-1">
                        <p>Total videos: {channelVideos.length}</p>
                    </div>

                    <div className="text-sm text-muted-foreground">
                        <a
                            href={channel.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline"
                        >
                            Visit on YouTube →
                        </a>
                    </div>
                </div>
            </Card>

            {/* Videos by Year */}
            {sortedYears.length > 0 ? (
                <div className="space-y-3">
                    <h3 className="text-lg font-semibold">Videos by Year</h3>
                    {sortedYears.map((year) => {
                        const isExpanded = expandedYears[year];
                        const yearVideos = videosByYear.get(year) || [];

                        return (
                            <Card key={year} className="p-4">
                                <div
                                    className="cursor-pointer flex items-center justify-between"
                                    onClick={() =>
                                        setExpandedYears((prev) => ({
                                            ...prev,
                                            [year]: !prev[year],
                                        }))
                                    }
                                >
                                    <h4 className="font-semibold">
                                        {year} ({yearVideos.length} videos)
                                    </h4>
                                    {isExpanded ? (
                                        <ChevronUp className="h-4 w-4" />
                                    ) : (
                                        <ChevronDown className="h-4 w-4" />
                                    )}
                                </div>

                                {isExpanded && (
                                    <div className="pt-4 space-y-2">
                                        {yearVideos.map((video) => (
                                            <div
                                                key={video.id}
                                                className="text-sm p-2 bg-muted/50 rounded flex items-center justify-between"
                                            >
                                                <div className="flex-1">
                                                    <p className="font-medium">{video.title}</p>
                                                    {video.description && (
                                                        <p className="text-xs text-muted-foreground line-clamp-1">
                                                            {video.description}
                                                        </p>
                                                    )}
                                                </div>
                                                <a
                                                    href={video.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="ml-2 text-xs text-blue-600 hover:underline"
                                                >
                                                    Watch
                                                </a>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </Card>
                        );
                    })}
                </div>
            ) : (
                <Card className="p-6 text-center">
                    <p className="text-muted-foreground">No videos from this channel yet</p>
                </Card>
            )}
        </div>
    );
}
