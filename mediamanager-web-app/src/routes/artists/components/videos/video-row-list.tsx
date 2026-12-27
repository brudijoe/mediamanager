import type { ReactNode } from "react";
import { Link2 } from "lucide-react";
import { RatingBadge } from "@/components/common/rating-badge";
import { FramedRows, LinkRow, RowList } from "@/components/common/row-list";
import { RewatchBadge } from "@/components/common/rewatch-badge";
import { countLabel } from "@/lib/count-label";
import { videoPagePath } from "@/lib/video-page-path";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";
import type { VideoDto } from "@/types/types";
import { otherGroupVideoIds, pickVideos } from "./pick-videos";
import { videoName } from "./video-name";
import { VideoThumbnail } from "./video-thumbnail";

/** Best rating first; unrated and skipped videos last. A copy, so the cached list keeps its order. */
function sortByRating(videos: VideoDto[]): VideoDto[] {
    return [...videos].sort((first, second) => (second.rating ?? 0) - (first.rating ?? 0));
}

/** Watched again most often first, ties by rating. */
function sortByRewatches(videos: VideoDto[]): VideoDto[] {
    return sortByRating(videos).sort((first, second) => second.rewatches.length - first.rewatches.length);
}

/**
 * The rows of a list: one video each, or all videos of the list that belong together (ADR 0051), in the
 * order of the backend. These stand where the first of them would.
 */
function groupRelated(videos: VideoDto[]): VideoDto[][] {
    const groups: VideoDto[][] = [];
    for (const video of videos) {
        if (groups.some((group) => group.includes(video))) {
            continue;
        }
        const group = pickVideos(videos, video.groupVideoIds);
        groups.push(group.length > 0 ? group : [video]);
    }
    return groups;
}

/** One video: "[10] · [5x] · 26:33 · 4 members · 2 highlights", each part only when there is something to show. */
function VideoRow({ artistName, video, to, note, showRelatedCount = false }: {
    artistName?: string;
    video: VideoDto;
    to: string;
    note?: ReactNode;
    showRelatedCount?: boolean;
}) {
    const relatedCount = otherGroupVideoIds(video).length;
    const highlightCount = video.highlights?.length ?? 0;
    return (
        <LinkRow
            to={to}
            note={note}
            picture={<VideoThumbnail url={video.thumbnailUrl} title={video.title || "video"} className="w-20" />}
            title={videoName(video)}
            meta={[
                (video.rating !== null || video.skipped) && <RatingBadge key="rating" kind="videos" rating={video.rating} skipped={video.skipped} />,
                video.rewatches.length > 0 && <RewatchBadge key="rewatches" count={video.rewatches.length} />,
                !artistName && video.artistName,
                video.durationSeconds !== null && formatYouTubeTimestamp(video.durationSeconds),
                video.members.length > 0 && countLabel(video.members.length, "member", "members"),
                highlightCount > 0 && countLabel(highlightCount, "highlight", "highlights"),
                showRelatedCount && relatedCount > 0 && countLabel(relatedCount, "related video", "related videos"),
            ]}
        />
    );
}

/** Videos of the list that belong together, in one frame that says so on the right. */
function RelatedRows({ artistName, videos, linkTo }: {
    artistName?: string;
    videos: VideoDto[];
    linkTo: (video: VideoDto) => string;
}) {
    const label = countLabel(videos.length, "related video", "related videos");
    // Hidden from screen readers, because the list has the same name.
    const note = (
        <span aria-hidden="true" className="flex items-center gap-2">
            <Link2 className="size-4 text-section-videos" />
            {label}
        </span>
    );
    return (
        <FramedRows label={label}>
            {videos.map((video, index) => (
                <VideoRow
                    key={video.id}
                    artistName={artistName}
                    video={video}
                    to={linkTo(video)}
                    note={index === 0 && note}
                />
            ))}
        </FramedRows>
    );
}

function defaultLink(video: VideoDto): string {
    return videoPagePath(video) ?? "/videos";
}

type VideoRowListProps = {
    /** The artist of the page. Left out for videos of several artists: then each row names its own. */
    artistName?: string;
    videos: VideoDto[];
    /** Where a row leads, for a list with video pages of its own. Default: the video's page, else the Videos page with its card. */
    linkTo?: (video: VideoDto) => string;
    /**
     * Default: best rating first, with the videos that belong together below each other. The other orders
     * leave every video in its own place: "given" is the order they are passed in, e.g. that of the related videos.
     */
    order?: "rating" | "rewatches" | "given";
    /** Names the list for screen readers, e.g. "tripleS videos from 2026". */
    label: string;
};

/** Videos as short rows. Used on an artist's videos, the keyword page and Entertainment. */
export function VideoRowList({ artistName, videos, linkTo = defaultLink, order = "rating", label }: VideoRowListProps) {
    if (order === "rating") {
        return (
            <RowList label={label}>
                {groupRelated(sortByRating(videos)).map((group) => {
                    const [video] = group;
                    if (group.length > 1) {
                        return <RelatedRows key={video.id} artistName={artistName} videos={group} linkTo={linkTo} />;
                    }
                    // The others are not in this list, e.g. from another year: then only their number.
                    return <VideoRow key={video.id} artistName={artistName} video={video} to={linkTo(video)} showRelatedCount />;
                })}
            </RowList>
        );
    }

    let sortedVideos = videos;
    if (order === "rewatches") {
        sortedVideos = sortByRewatches(videos);
    }

    return (
        <RowList label={label}>
            {sortedVideos.map((video) => (
                <VideoRow key={video.id} artistName={artistName} video={video} to={linkTo(video)} />
            ))}
        </RowList>
    );
}
