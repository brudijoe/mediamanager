import { Music, Sparkles, Video } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { getRatingLevel } from "@/lib/rating";

// One color per level, from green (10) to red (1); the colors are tokens in index.css.
// Full class names, so Tailwind finds them in the source.
const ratingClassNames: Record<number, string> = {
    10: "bg-rating-10/15 text-rating-10",
    9: "bg-rating-9/15 text-rating-9",
    8: "bg-rating-8/15 text-rating-8",
    7: "bg-rating-7/15 text-rating-7",
    6: "bg-rating-6/15 text-rating-6",
    5: "bg-rating-5/15 text-rating-5",
    4: "bg-rating-4/15 text-rating-4",
    3: "bg-rating-3/15 text-rating-3",
    2: "bg-rating-2/15 text-rating-2",
    1: "bg-rating-1/15 text-rating-1",
};

/** The same icons as the sections: camera, note and star. */
const kinds = {
    videos: { icon: Video, label: "Video rating" },
    music: { icon: Music, label: "Music rating" },
    highlights: { icon: Sparkles, label: "Highlight rating" },
};

type RatingBadgeProps = {
    rating: number | null;
    /** What is rated: a badge always shows its icon, so every rating looks the same on every page. */
    kind: keyof typeof kinds;
    /** Seen, but deliberately not rated (ADR 0019); then there is no rating. */
    skipped?: boolean;
};

/** A rating as a small badge, e.g. "9" for a video or "7.5" for an album average. */
export function RatingBadge({ rating, kind, skipped = false }: RatingBadgeProps) {
    // Gray like the Skip chip: a skip is no judgement, so it gets no rating color.
    if (skipped) {
        return <Badge variant="outline" className="text-muted-foreground">Skipped</Badge>;
    }
    if (rating === null) {
        return <span className="text-muted-foreground">—</span>;
    }

    const { icon: Icon, label } = kinds[kind];
    return (
        <Badge
            variant="secondary"
            // One width for "8" and "7.8", so the ratings of a list line up.
            className={cn("min-w-13 tabular-nums", ratingClassNames[getRatingLevel(rating)])}
            aria-label={`${label} ${rating}`}
        >
            <Icon aria-hidden="true" data-icon="inline-start" />
            {rating}
        </Badge>
    );
}
