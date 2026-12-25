import { RatingBadge } from "@/components/common/rating-badge";
import { LinkRow, RowList } from "@/components/common/row-list";
import { RewatchBadge } from "@/components/common/rewatch-badge";
import { countLabel } from "@/lib/count-label";
import { videoPagePath } from "@/lib/video-page-path";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";
import type { VideoDto } from "@/types/types";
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

/** One video: "[10] · [5x] · 26:33 · 4 members · 2 highlights", each part only when there is something to show. */
function VideoRow({ artistName, video, to }: { artistName?: string; video: VideoDto; to: string }) {
    const highlightCount = video.highlights?.length ?? 0;
    return (
        <LinkRow
            to={to}
            picture={<VideoThumbnail url={video.thumbnailUrl} title={video.title || "video"} className="w-20" />}
            title={videoName(video)}
            meta={[
                (video.rating !== null || video.skipped) && <RatingBadge key="rating" kind="videos" rating={video.rating} skipped={video.skipped} />,
                video.rewatches.length > 0 && <RewatchBadge key="rewatches" count={video.rewatches.length} />,
                !artistName && video.artistName,
                video.durationSeconds !== null && formatYouTubeTimestamp(video.durationSeconds),
                video.members.length > 0 && countLabel(video.members.length, "member", "members"),
                highlightCount > 0 && countLabel(highlightCount, "highlight", "highlights"),
            ]}
        />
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
    /** Default: best rating first. */
    order?: "rating" | "rewatches";
    /** Names the list for screen readers, e.g. "tripleS videos from 2026". */
    label: string;
};

/** Videos as short rows. Used on an artist's videos, the keyword page and Entertainment. */
export function VideoRowList({ artistName, videos, linkTo = defaultLink, order = "rating", label }: VideoRowListProps) {
    let sortedVideos = sortByRating(videos);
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
