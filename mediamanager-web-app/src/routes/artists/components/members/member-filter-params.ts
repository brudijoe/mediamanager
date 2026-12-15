import { useSearchParams } from "react-router";

/**
 * "Only former" of the Members tab, kept in the URL (?status=former), because the
 * "Filters" menu sits in the artist page's toolbar and the list in the tab.
 */
export function useOnlyFormerParam() {
    const [searchParams, setSearchParams] = useSearchParams();
    const onlyFormer = searchParams.get("status") === "former";

    function setOnlyFormer(value: boolean) {
        setSearchParams(
            (current) => {
                const next = new URLSearchParams(current);
                if (value) {
                    next.set("status", "former");
                } else {
                    next.delete("status");
                }
                return next;
            },
            // replace: changing a filter should not fill the browser history.
            { replace: true },
        );
    }

    return { onlyFormer, setOnlyFormer };
}
