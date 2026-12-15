import { useSearchParams } from "react-router";
import { readRatingFilter } from "@/lib/rating";

/**
 * The rating filter of the Videos tab, kept in the URL (?videoRating=9), because the "Filters"
 * menu sits in the artist page's toolbar and the list in the tab, and "Back" from a video keeps it.
 * Its own name, so it does not change the music filters when switching tabs.
 * All videos are shown at first, so the tab never looks emptier than it is.
 */
export function useVideoRatingParam() {
    const [searchParams, setSearchParams] = useSearchParams();

    function setVideoRating(value: string) {
        setSearchParams(
            (current) => {
                const next = new URLSearchParams(current);
                if (value === "all") {
                    next.delete("videoRating");
                } else {
                    next.set("videoRating", value);
                }
                return next;
            },
            // replace: changing a filter should not fill the browser history.
            { replace: true },
        );
    }

    return { videoRating: readRatingFilter(searchParams.get("videoRating")), setVideoRating };
}
