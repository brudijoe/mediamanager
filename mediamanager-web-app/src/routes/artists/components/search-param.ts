import { useSearchParams } from "react-router";

/**
 * The search of a videos or highlights page, kept in the URL (?q=funny) like the rating filter:
 * "Back" from a video brings it back, a year link keeps it, and a keyword badge can link to it.
 */
export function useSearchParam() {
    const [searchParams, setSearchParams] = useSearchParams();

    function setSearch(value: string) {
        setSearchParams(
            (current) => {
                const next = new URLSearchParams(current);
                if (value === "") {
                    next.delete("q");
                } else {
                    next.set("q", value);
                }
                return next;
            },
            // replace: every typed letter should not become a step in the browser history.
            { replace: true },
        );
    }

    return { search: searchParams.get("q") ?? "", setSearch };
}
