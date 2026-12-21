import { useSearchParams } from "react-router";
import { readRatingFilter } from "@/lib/rating";

/**
 * Each list keeps its own rating filter in the URL (?videoRating=9, ?highlightRating=8), because
 * the "Filters" menu and the list are separate components, a year link keeps it, and "Back" from
 * a video restores it. Separate names, so one list's filter does not change another's.
 */
export type RatingParamName = "videoRating" | "highlightRating";

/** The chosen minimum rating, "all" at first, so a list never looks emptier than it is. */
export function useRatingParam(paramName: RatingParamName) {
    const [searchParams, setSearchParams] = useSearchParams();

    function setRating(value: string) {
        setSearchParams(
            (current) => {
                const next = new URLSearchParams(current);
                if (value === "all") {
                    next.delete(paramName);
                } else {
                    next.set(paramName, value);
                }
                return next;
            },
            // replace: changing a filter should not fill the browser history.
            { replace: true },
        );
    }

    return { rating: readRatingFilter(searchParams.get(paramName)), setRating };
}
