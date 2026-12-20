import { Link } from "react-router";
import { MetaLine } from "@/components/common/meta-line";
import { RatingBadge } from "@/components/common/rating-badge";
import { videoPath } from "@/lib/slug";
import type { VideoDto } from "@/types/types";
import { VideoThumbnail } from "./video-thumbnail";

function countLabel(count: number, singular: string, plural: string): string {
    if (count === 1) {
        return `1 ${singular}`;
    }
    return `${count} ${plural}`;
}

/** "4 members · 2 highlights · [10]"; each part only when there is something to show, the rating (or "Skipped") always last. */
function VideoMeta({ video }: { video: VideoDto }) {
    const highlightCount = video.highlights?.length ?? 0;
    return (
        <MetaLine
            items={[
                video.members.length > 0 && countLabel(video.members.length, "member", "members"),
                highlightCount > 0 && countLabel(highlightCount, "highlight", "highlights"),
                (video.rating !== null || video.skipped) && <RatingBadge key="rating" rating={video.rating} skipped={video.skipped} />,
            ]}
        />
    );
}

/** Our description first; the YouTube title only when there is none. */
function videoName(video: VideoDto): string {
    return video.description?.trim() || video.title?.trim() || "Untitled video";
}

/** Best rating first; unrated and skipped videos last. A copy, so the cached list keeps its order. */
function sortByRating(videos: VideoDto[]): VideoDto[] {
    return [...videos].sort((first, second) => (second.rating ?? 0) - (first.rating ?? 0));
}

/** One video in a box. The whole row opens the video page, like a release on the Music tab. */
// artistName is our artist's name, because the URL needs it.
function VideoRow({ artistName, video }: { artistName: string; video: VideoDto }) {
    return (
        <li>
            <Link
                to={videoPath(artistName, video.publishedAt, video.id)}
                className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
            >
                <VideoThumbnail url={video.thumbnailUrl} title={video.title || "video"} className="w-20" />
                <span className="min-w-0 flex-1">
                    <span className="block break-words font-semibold leading-snug">{videoName(video)}</span>
                    <VideoMeta video={video} />
                </span>
            </Link>
        </li>
    );
}

type VideoRowListProps = {
    artistName: string;
    videos: VideoDto[];
    /** Names the list for screen readers, e.g. "tripleS videos from 2026". */
    label: string;
};

/** Videos as short rows, best rating first. Used on the Videos tab and the keyword page. */
export function VideoRowList({ artistName, videos, label }: VideoRowListProps) {
    return (
        <ul aria-label={label} className="space-y-1">
            {sortByRating(videos).map((video) => (
                <VideoRow key={video.id} artistName={artistName} video={video} />
            ))}
        </ul>
    );
}
