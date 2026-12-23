import { useUrlParams } from "./url-params";

/**
 * The search of the artists, a videos or a highlights page, kept in the URL (?q=funny) like the rating filter:
 * "Back" from a video brings it back, a year link keeps it, and a keyword badge can link to it.
 */
export function useSearchParam() {
    const { searchParams, setParam } = useUrlParams();

    function setSearch(value: string) {
        if (value === "") {
            setParam("q", null);
        } else {
            setParam("q", value);
        }
    }

    return { search: searchParams.get("q") ?? "", setSearch };
}
