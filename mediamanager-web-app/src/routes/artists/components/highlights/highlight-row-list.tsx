import { RatingBadge } from "@/components/common/rating-badge";
import { LinkRow, RowList } from "@/components/common/row-list";
import { videoPath } from "@/lib/slug";
import { formatHighlightTime, highlightTitle } from "../videos/highlight-label";
import { HighlightPicture } from "../videos/highlight-picture";
import { videoName } from "../videos/video-name";
import type { HighlightWithVideo } from "./highlight-with-video";

/** Best rating first, unrated last. A copy, so the cached list keeps its order. */
function sortByRating(items: HighlightWithVideo[]): HighlightWithVideo[] {
    return [...items].sort((first, second) => (second.highlight.rating ?? 0) - (first.highlight.rating ?? 0));
}

/**
 * One highlight, like a video row: the title, then its rating, time and video (unless it has the same name).
 * The whole row opens the video page, where the highlight can be played, edited or deleted.
 */
function HighlightRow({ artistName, item }: { artistName: string; item: HighlightWithVideo }) {
    const { highlight, video } = item;
    // The video's own artist: on a member's page, a collaboration may belong to another artist.
    // Videos with highlights here always have one; the page's artist is only the fallback the type needs.
    const videoArtistName = video.artistName ?? artistName;
    const title = highlightTitle(highlight);
    // A video often takes over the title of its only highlight (ADR 0025); the same name twice says nothing.
    const showVideoName = videoName(video) !== title;
    return (
        <LinkRow
            to={videoPath(videoArtistName, video.publishedAt, video.id)}
            picture={<HighlightPicture highlight={highlight} framesBlocked={video.framesBlocked} title={title} compact className="w-20 rounded-md" />}
            title={title}
            meta={[
                highlight.rating !== null && <RatingBadge key="rating" rating={highlight.rating} />,
                formatHighlightTime(highlight),
                // Last, because a long name wraps on a phone.
                showVideoName && <span key="video" className="min-w-0 break-words">{videoName(video)}</span>,
            ]}
        />
    );
}

type HighlightRowListProps = {
    /** The artist of the page. */
    artistName: string;
    items: HighlightWithVideo[];
    /** Names the list for screen readers, e.g. "tripleS highlights from 2026". */
    label: string;
};

/** Highlights as short rows, best rating first, like the video rows. */
export function HighlightRowList({ artistName, items, label }: HighlightRowListProps) {
    return (
        <RowList label={label}>
            {sortByRating(items).map((item) => (
                <HighlightRow key={item.highlight.id} artistName={artistName} item={item} />
            ))}
        </RowList>
    );
}
