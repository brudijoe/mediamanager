import { useSearchParams } from "react-router";
import { releaseTypes } from "@/lib/album";
import { readRatingFilter } from "@/lib/rating";
import type { ReleaseType } from "@/types/types";

export type MusicView = "releases" | "songs";

// Songs: the value is the minimum rating. "All" still leaves out unrated and skipped songs.
export const minRatingItems = [
    { label: "10", value: "10" },
    { label: "9+", value: "9" },
    { label: "8+", value: "8" },
    { label: "All", value: "1" },
];

// Starts with the favorites; lower ratings are one click away.
const defaultMinRating = "10";

function readView(value: string | null): MusicView {
    if (value === "songs") {
        return "songs";
    }
    return "releases";
}

/** Missing means all types are on. An empty value means the user turned all of them off. */
function readVisibleTypes(value: string | null): ReleaseType[] {
    if (value === null) {
        return releaseTypes;
    }
    const chosen = value.split(",");
    return releaseTypes.filter((type) => chosen.includes(type));
}

function readMinRating(value: string | null): string {
    const isKnown = minRatingItems.some((item) => item.value === value);
    if (isKnown && value) {
        return value;
    }
    return defaultMinRating;
}

/**
 * The music filters of the artist page. They live in the URL (?view=songs&types=album&rating=9),
 * "rating" for the songs and "releaseRating" for the releases (their averages, all shown at first),
 * because the "Filters" menu sits in the artist page's toolbar and the list in the Music tab,
 * and because coming back from an album page with "Back" keeps them.
 * Default values are left out, so a plain artist link stays short.
 */
export function useMusicFilterParams() {
    const [searchParams, setSearchParams] = useSearchParams();

    function update(name: string, value: string | null) {
        setSearchParams(
            (current) => {
                const next = new URLSearchParams(current);
                if (value === null) {
                    next.delete(name);
                } else {
                    next.set(name, value);
                }
                return next;
            },
            // replace: changing a filter should not fill the browser history.
            { replace: true },
        );
    }

    function setView(view: MusicView) {
        if (view === "releases") {
            update("view", null);
        } else {
            update("view", view);
        }
    }

    function setVisibleTypes(types: ReleaseType[]) {
        if (types.length === releaseTypes.length) {
            update("types", null);
        } else {
            update("types", types.join(","));
        }
    }

    function setMinRating(minRating: string) {
        if (minRating === defaultMinRating) {
            update("rating", null);
        } else {
            update("rating", minRating);
        }
    }

    function setReleaseRating(value: string) {
        if (value === "all") {
            update("releaseRating", null);
        } else {
            update("releaseRating", value);
        }
    }

    return {
        view: readView(searchParams.get("view")),
        releaseRating: readRatingFilter(searchParams.get("releaseRating")),
        setReleaseRating,
        visibleTypes: readVisibleTypes(searchParams.get("types")),
        minRating: readMinRating(searchParams.get("rating")),
        setView,
        setVisibleTypes,
        setMinRating,
    };
}
