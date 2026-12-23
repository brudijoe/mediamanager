import type { ReactNode } from "react";
import { useParams } from "react-router";
import { CircleAlert, Sparkles, Tags, Video } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { KEYWORDS_PATH } from "@/components/layout/header-links";
import { StatusSection, StatusSectionSkeleton } from "@/components/layout/status-board";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useKeywords } from "@/hooks/useKeywords";
import { useVideos } from "@/hooks/useVideos";
import { getVideoKeywords } from "@/lib/video-keywords";
import { HighlightRowList } from "@/routes/artists/components/highlights/highlight-row-list";
import { keywordHighlightsOf } from "@/routes/artists/components/highlights/highlight-with-video";
import { VideoRowList } from "@/routes/artists/components/videos/video-row-list";
import type { VideoDto } from "@/types/types";

/** Side by side on a wide screen, so the few highlights are not below a long list of videos. */
function Sections({ children }: { children: ReactNode }) {
    return <div className="grid items-start gap-6 lg:grid-cols-2">{children}</div>;
}

function KeywordUsageSkeleton() {
    return (
        <div role="status" aria-label="Loading keyword">
            <Sections>
                <StatusSectionSkeleton><Skeleton className="h-60 rounded-xl" /></StatusSectionSkeleton>
                <StatusSectionSkeleton><Skeleton className="h-60 rounded-xl" /></StatusSectionSkeleton>
            </Sections>
        </div>
    );
}

/** The videos and highlights with the keyword. Each row opens the video's page, where it can be removed. */
function KeywordUsage({ keyword, videos }: { keyword: string; videos: VideoDto[] }) {
    // Counted like in the table: a video also has the keywords of its highlights.
    const keywordVideos = videos.filter((video) => getVideoKeywords(video).includes(keyword));
    const highlights = keywordHighlightsOf(videos, keyword);

    if (keywordVideos.length === 0) {
        return <EmptyState icon={Tags} title="No video or highlight uses this keyword" />;
    }
    return (
        <Sections>
            <StatusSection
                title="Videos"
                icon={<Video aria-hidden="true" className="size-4 text-section-videos" />}
                count={keywordVideos.length}
            >
                <Card className="p-2">
                    <VideoRowList videos={keywordVideos} label={`Videos with ${keyword}`} />
                </Card>
            </StatusSection>
            <StatusSection
                title="Highlights"
                icon={<Sparkles aria-hidden="true" className="size-4 text-section-highlights" />}
                count={highlights.length}
            >
                {highlights.length === 0 ? (
                    <EmptyState icon={Sparkles} color="highlights" title="No highlight uses this keyword" />
                ) : (
                    <Card className="p-2">
                        <HighlightRowList items={highlights} label={`Highlights with ${keyword}`} />
                    </Card>
                )}
            </StatusSection>
        </Sections>
    );
}

/**
 * "/keywords/:keyword": everything that uses a keyword, whoever the artist is. Only unused keywords
 * can be deleted (ADR 0015), so this shows where one still has to be removed. It filters the videos
 * the app has already loaded, the backend gets no request of its own.
 */
export function KeywordPage() {
    const { keyword = "" } = useParams<{ keyword: string }>();
    const { data: keywords = [], isPending: keywordsPending } = useKeywords();
    const { data: videos = [], isPending: videosPending } = useVideos();

    let content = <KeywordUsage keyword={keyword} videos={videos} />;
    if (keywordsPending || videosPending) {
        content = <KeywordUsageSkeleton />;
    } else if (!keywords.some((item) => item.name === keyword)) {
        content = <EmptyState icon={CircleAlert} title="Keyword not found" />;
    }

    return (
        <section className="space-y-3">
            {/* One wrapper, so space-y-3 adds no gap for the hidden title. */}
            <div>
                <h1 className="sr-only">{keyword}</h1>
                <DetailBreadcrumb parents={[{ label: "Keywords", to: KEYWORDS_PATH }]} current={keyword} />
            </div>
            {content}
        </section>
    );
}
