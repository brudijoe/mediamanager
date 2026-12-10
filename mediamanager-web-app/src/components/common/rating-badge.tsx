import { cn } from "cn";
import { Badge } from "@/components/ui/badge";

/**
 * Every rating from 7 to 10 is good, so there is no red or amber here.
 * The badge just gets more prominent the higher the rating is:
 * 10 = strong green, 9 = light green, 8 = gray, 7 = outline.
 */
function getRatingClassName(rating: number) {
    if (rating >= 10) {
        return "bg-success/20 text-success";
    }
    if (rating >= 9) {
        return "bg-success/10 text-success";
    }
    return undefined;
}

type RatingBadgeProps = {
    rating: number | null;
};

/** Video rating as a small badge, e.g. "9". */
export function RatingBadge({ rating }: RatingBadgeProps) {
    if (rating === null) {
        return <span className="text-muted-foreground">—</span>;
    }

    let variant: "secondary" | "outline" = "secondary";
    if (rating < 8) {
        variant = "outline";
    }

    return (
        <Badge
            variant={variant}
            className={cn("w-8 tabular-nums", getRatingClassName(rating))}
            aria-label={`Rating ${rating}`}
        >
            {rating}
        </Badge>
    );
}
