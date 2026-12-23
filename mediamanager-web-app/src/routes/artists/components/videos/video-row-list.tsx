import { RatingBadge } from "@/components/common/rating-badge";
import { LinkRow, RowList } from "@/components/common/row-list";
import { countLabel } from "@/lib/count-label";
import { videoPath } from "@/lib/slug";
import type { VideoDto } from "@/types/types";
import { videoName } from "./video-name";
import { VideoThumbnail } from "./video-thumbnail";

/** Best rating first; unrated and skipped videos last. A copy, so the cached list keeps its order. */
function sortByRating(videos: VideoDto[]): VideoDto[] {
    return [...videos].sort((first, second) => (second.rating ?? 0) - (first.rating ?? 0));
}

/** The video's page. It belongs to the artist, so a video without one leads to the Videos page, where it is listed. */
function videoLink(artistName: string | null, video: VideoDto): string {
    if (!artistName) {
        return "/videos";
    }
    return videoPath(artistName, video.publishedAt, video.id);
}

/** One video: "[10] · 4 members · 2 highlights", each part only when there is something to show. */
// artistName is our artist's name, because the URL needs it.
function VideoRow({ artistName, video }: { artistName?: string; video: VideoDto }) {
    const highlightCount = video.highlights?.length ?? 0;
    return (
        <LinkRow
            to={videoLink(artistName ?? video.artistName, video)}
            picture={<VideoThumbnail url={video.thumbnailUrl} title={video.title || "video"} className="w-20" />}
            title={videoName(video)}
            meta={[
                (video.rating !== null || video.skipped) && <RatingBadge key="rating" rating={video.rating} skipped={video.skipped} />,
                !artistName && video.artistName,
                video.members.length > 0 && countLabel(video.members.length, "member", "members"),
                highlightCount > 0 && countLabel(highlightCount, "highlight", "highlights"),
            ]}
        />
    );
}

type VideoRowListProps = {
    /** The artist of the page. Left out for videos of several artists: then each row names its own. */
    artistName?: string;
    videos: VideoDto[];
    /** Names the list for screen readers, e.g. "tripleS videos from 2026". */
    label: string;
};

/** Videos as short rows, best rating first. Used on an artist's videos and the keyword page. */
export function VideoRowList({ artistName, videos, label }: VideoRowListProps) {
    return (
        <RowList label={label}>
            {sortByRating(videos).map((video) => (
                <VideoRow key={video.id} artistName={artistName} video={video} />
            ))}
        </RowList>
    );
}
