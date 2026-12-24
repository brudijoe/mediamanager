import type { ReactNode } from "react";
import { useParams } from "react-router";
import { CircleAlert, Sparkles, Video } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { TAGS_PATH } from "@/components/layout/header-links";
import { StatusSection, StatusSectionSkeleton } from "@/components/layout/status-board";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useKeywords } from "@/hooks/useKeywords";
import { useVideos } from "@/hooks/useVideos";
import { tagGroupPath } from "@/lib/slug";
import { TAG_GROUPS, type TagGroupInfo } from "@/lib/tag-groups";
import { HighlightRowList } from "@/routes/artists/components/highlights/highlight-row-list";
import { VideoRowList } from "@/routes/artists/components/videos/video-row-list";
import { tagGroupLooks } from "./tag-group-looks";
import { tagUsage, type TagUsage } from "./tag-usage";

/** Side by side on a wide screen, so the few highlights are not below a long list of videos. */
function Sections({ children }: { children: ReactNode }) {
    return <div className="grid items-start gap-6 lg:grid-cols-2">{children}</div>;
}

function TagUsageSkeleton() {
    return (
        <div role="status" aria-label="Loading tag">
            <Sections>
                <StatusSectionSkeleton><Skeleton className="h-60 rounded-xl" /></StatusSectionSkeleton>
                <StatusSectionSkeleton><Skeleton className="h-60 rounded-xl" /></StatusSectionSkeleton>
            </Sections>
        </div>
    );
}

/** The videos and highlights with the tag. Each row opens the video's page, where it can be removed. */
function TagUsageSections({ name, group, usage: { videos, highlights } }: { name: string; group: TagGroupInfo; usage: TagUsage }) {
    if (videos.length === 0) {
        return <EmptyState {...tagGroupLooks[group.value]} title={`No video or highlight uses this ${group.singular}`} />;
    }
    return (
        <Sections>
            <StatusSection
                title="Videos"
                icon={<Video aria-hidden="true" className="size-4 text-section-videos" />}
                count={videos.length}
            >
                <Card className="p-2">
                    <VideoRowList videos={videos} label={`Videos with ${name}`} />
                </Card>
            </StatusSection>
            <StatusSection
                title="Highlights"
                icon={<Sparkles aria-hidden="true" className="size-4 text-section-highlights" />}
                count={highlights.length}
            >
                {highlights.length === 0 ? (
                    <EmptyState icon={Sparkles} color="highlights" title={`No highlight uses this ${group.singular}`} />
                ) : (
                    <Card className="p-2">
                        <HighlightRowList items={highlights} label={`Highlights with ${name}`} />
                    </Card>
                )}
            </StatusSection>
        </Sections>
    );
}

/**
 * "/tags/topics/movies": everything that uses a tag as this kind, whoever the artist or channel is.
 * Only unused tags can be deleted (ADR 0015), so this shows where one still has to be removed. It
 * filters the videos the app has already loaded, the backend gets no request of its own.
 */
export function TagPage() {
    const { group: segment, tag: name = "" } = useParams<{ group: string; tag: string }>();
    const group = TAG_GROUPS.find((info) => info.segment === segment);
    const { data: tags = [], isPending: tagsPending } = useKeywords();
    const { data: videos = [], isPending: videosPending } = useVideos();

    if (!group) {
        return <EmptyState icon={CircleAlert} title="Tag not found" />;
    }

    const tag = tags.find((item) => item.name === name && item.groups.includes(group.value));
    let content = <EmptyState icon={CircleAlert} title={`${group.singularLabel} not found`} />;
    if (tagsPending || videosPending) {
        content = <TagUsageSkeleton />;
    } else if (tag) {
        content = <TagUsageSections name={name} group={group} usage={tagUsage(tag, group.value, videos)} />;
    }

    return (
        <section className="space-y-3">
            {/* One wrapper, so space-y-3 adds no gap for the hidden title. */}
            <div>
                <h1 className="sr-only">{name}</h1>
                <DetailBreadcrumb
                    parents={[{ label: "Tags", to: TAGS_PATH }, { label: group.label, to: tagGroupPath(group.value) }]}
                    current={name}
                />
            </div>
            {content}
        </section>
    );
}
