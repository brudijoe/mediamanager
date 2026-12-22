import { useUrlParams } from "../url-params";

/**
 * "Only former" of the members page, kept in the URL (?status=former), because the
 * "Filters" menu and the list are separate components.
 */
export function useOnlyFormerParam() {
    const { searchParams, setParam } = useUrlParams();
    const onlyFormer = searchParams.get("status") === "former";

    function setOnlyFormer(value: boolean) {
        if (value) {
            setParam("status", "former");
        } else {
            setParam("status", null);
        }
    }

    return { onlyFormer, setOnlyFormer };
}
