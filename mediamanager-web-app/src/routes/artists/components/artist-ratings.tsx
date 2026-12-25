import { RatingBadge } from "@/components/common/rating-badge";

type ArtistRatingsProps = {
    /** The average of the watched videos; null when none is rated. */
    videoRating: number | null;
    /** The average of the songs of the listened releases; null when none is rated. */
    musicRating: number | null;
};

/** "[camera 7.8] [note 6.7]", on the artist's card and details page. Nothing without a rating. */
export function ArtistRatings({ videoRating, musicRating }: ArtistRatingsProps) {
    if (videoRating === null && musicRating === null) {
        return null;
    }
    return (
        <span className="flex flex-wrap gap-1">
            {videoRating !== null && <RatingBadge rating={videoRating} kind="videos" />}
            {musicRating !== null && <RatingBadge rating={musicRating} kind="music" />}
        </span>
    );
}
