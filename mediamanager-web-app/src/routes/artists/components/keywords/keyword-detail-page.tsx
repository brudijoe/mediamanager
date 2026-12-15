import { useOutletContext, useParams } from "react-router";
import { CircleAlert, SearchX } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { EmptyState } from "@/components/common/empty-state";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { PageHeader } from "@/components/layout/page-header";
import { DetailCard, DetailRow } from "@/components/common/detail-card";
import { useVideos } from "@/hooks/useVideos";
import { artistBreadcrumbParents } from "../artist/artist-breadcrumb";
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
            <DetailBreadcrumb parents={artistBreadcrumbParents(artist.name)} current={keyword} />
            <PageHeader title={keyword} />
            <DetailCard>
                <DetailRow label="Videos">{videos.length}</DetailRow>
                <DetailRow label="Highlights">{highlights.length}</DetailRow>
            </DetailCard>

            {videos.length === 0 && (
                <EmptyState icon={SearchX} title="No videos with this keyword" />
            )}
            {videos.length > 0 && <KeywordVideosByYear artist={artist} videos={videos} />}
            {highlights.length > 0 && <HighlightsByYear items={highlights} />}
        </div>
    );
}
