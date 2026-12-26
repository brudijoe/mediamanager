import { useSearchParams } from "react-router";

/** The values of a "Filters" list in the URL. Missing means all are on; an empty value means the user turned all of them off. */
export function readVisible<Value extends string>(param: string | null, all: Value[]): Value[] {
    if (param === null) {
        return all;
    }
    const chosen = param.split(",");
    return all.filter((value) => chosen.includes(value));
}

/** The reverse of `readVisible`: null for all values, so the default keeps the link short. */
export function visibleToParam(visible: string[], all: string[]): string | null {
    if (visible.length === all.length) {
        return null;
    }
    return visible.join(",");
}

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
