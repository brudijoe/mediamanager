import { readRatingFilter } from "@/lib/rating";
import { useUrlParams } from "./url-params";

/**
 * Each list keeps its own rating filter in the URL (?videoRating=9, ?highlightRating=8), because
 * the "Filters" menu and the list are separate components, a year link keeps it, and "Back" from
 * a video restores it. Separate names, so one list's filter does not change another's.
 */
export type RatingParamName = "videoRating" | "highlightRating";

/** The chosen minimum rating, "all" at first, so a list never looks emptier than it is. */
export function useRatingParam(paramName: RatingParamName) {
    const { searchParams, setParam } = useUrlParams();

    function setRating(value: string) {
        if (value === "all") {
            setParam(paramName, null);
        } else {
            setParam(paramName, value);
        }
    }

    return { rating: readRatingFilter(searchParams.get(paramName)), setRating };
}
