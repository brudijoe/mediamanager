import { NumberChange } from "@/components/common/number-change";
import { RatingBadge } from "@/components/common/rating-badge";
import type { SeenPeriod } from "@/lib/seen-videos";

type AverageRatingProps = {
    period: Pick<SeenPeriod<unknown>, "rating" | "change">;
    /** Which period it is, when the place does not say it, e.g. "2026". */
    label?: string | null;
};

/** The average rating of a period and how it changed since the one before: "[8.2] +0.4". */
export function AverageRating({ period, label }: AverageRatingProps) {
    const { rating, change } = period;
    return (
        <span className="inline-flex items-center gap-1">
            <RatingBadge rating={rating} />
            {change !== null && change !== 0 && <NumberChange change={change} formatNumber={(value) => value.toFixed(1)} />}
            {label && <span>({label})</span>}
        </span>
    );
}
