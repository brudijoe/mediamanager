import { Link } from "react-router";
import { MetaLine } from "@/components/common/meta-line";
import { RatingBadge } from "@/components/common/rating-badge";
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
 * One highlight in a box, like a video row: the title, then its video, time and rating.
 * The whole row opens the video page, where the highlight can be played, edited or deleted.
 */
function HighlightRow({ artistName, item }: { artistName: string; item: HighlightWithVideo }) {
    const { video } = item;
    // The video's own artist: on a member's page, a collaboration may belong to another artist.
    // Videos with highlights here always have one; the page's artist is only the fallback the type needs.
    const videoArtistName = video.artistName ?? artistName;
    return (
        <li>
            <Link
                to={videoPath(videoArtistName, video.publishedAt, video.id)}
                className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
            >
                <HighlightRowContent item={item} />
            </Link>
        </li>
    );
}

/** Thumbnail, title and the info line of a highlight row. */
function HighlightRowContent({ item }: { item: HighlightWithVideo }) {
    const { highlight, video } = item;
    return (
        <>
            <HighlightPicture highlight={highlight} framesBlocked={video.framesBlocked} title={highlightTitle(highlight)} compact className="w-20 rounded-md" />
            <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold leading-snug">{highlightTitle(highlight)}</span>
                <MetaLine
                    items={[
                        <span key="video" className="break-words">{videoName(video)}</span>,
                        formatHighlightTime(highlight),
                        highlight.rating !== null && <RatingBadge key="rating" rating={highlight.rating} />,
                    ]}
                />
            </span>
        </>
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
        <ul aria-label={label} className="space-y-1">
            {sortByRating(items).map((item) => (
                <HighlightRow key={item.highlight.id} artistName={artistName} item={item} />
            ))}
        </ul>
    );
}
