import { Link, useOutletContext, useParams } from "react-router";
import { CircleAlert, SearchX } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { useVideos } from "@/hooks/useVideos";
import { artistPath } from "@/lib/slug";
import { HighlightsByYear } from "../videos/highlights-by-year";
import { KeywordVideosByYear } from "./keyword-videos-by-year";
import { findKeywordMatches } from "./keyword-matches";

/**
 * Keyword page - all videos and highlights of one artist with a keyword, e.g. "funny".
 * This is for /artists/:artistSlug/keywords/:keyword
 */
export function KeywordDetailPage() {
    const { keyword } = useParams<{ keyword: string }>();
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: allVideos = [] } = useVideos();

    if (!keyword) {
        return <EmptyState icon={CircleAlert} title="Invalid parameters" />;
    }

    // The keyword is not checked against the keyword list on purpose:
    // the list may change, and an unknown keyword simply has no videos.
    const { videos, highlights } = findKeywordMatches(allVideos, artist.id, keyword);

    return (
        <div className="space-y-6">
            <div className="space-y-3">
                <PageHeader
                    title={keyword}
                    description={
                        <Link to={artistPath(artist.name)} className="hover:text-foreground hover:underline">
                            {artist.name}
                        </Link>
                    }
                />
                <p className="text-sm text-muted-foreground">
                    Total videos: {videos.length} · Total highlights: {highlights.length}
                </p>
            </div>

            {videos.length === 0 && (
                <EmptyState icon={SearchX} title="No videos with this keyword" />
            )}
            {videos.length > 0 && <KeywordVideosByYear artist={artist} videos={videos} />}
            {highlights.length > 0 && <HighlightsByYear items={highlights} />}
        </div>
    );
}
