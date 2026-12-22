import { useSearchParams } from "react-router";

/**
 * The search parameters of the page, and one function to set or remove one of them.
 * Filters and the search live in the URL, so "Back" from a video and the year links keep them.
 */
export function useUrlParams() {
    const [searchParams, setSearchParams] = useSearchParams();

    /** Sets the parameter, or removes it for null, so a default value keeps the link short. */
    function setParam(name: string, value: string | null) {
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
            // replace: a typed letter or a changed filter should not become a step in the browser history.
            { replace: true },
        );
    }

    return { searchParams, setParam };
}
