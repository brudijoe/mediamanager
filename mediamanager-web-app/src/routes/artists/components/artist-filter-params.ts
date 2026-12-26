import { ARTIST_GENDER_ITEMS, type ArtistGender } from "@/lib/artist-gender";
import { ARTIST_TYPE_ITEMS, type ArtistType } from "@/lib/artist-type";
import { useUrlParams } from "./url-params";

const allGenders = ARTIST_GENDER_ITEMS.map((gender) => gender.value);
const allTypes = ARTIST_TYPE_ITEMS.map((type) => type.value);

/** Missing means all are on. An empty value means the user turned all of them off. */
function readVisible<Value extends string>(param: string | null, all: Value[]): Value[] {
    if (param === null) {
        return all;
    }
    const chosen = param.split(",");
    return all.filter((value) => chosen.includes(value));
}

/**
 * The filters of the artists page. They live in the URL (?genders=female&types=group,band&disbanded=1&musicOnly=1),
 * so "Back" from an artist brings them back. Default values are left out, so the link stays short.
 */
export function useArtistFilterParams() {
    const { searchParams, setParam } = useUrlParams();

    function setVisibleGenders(genders: ArtistGender[]) {
        if (genders.length === allGenders.length) {
            setParam("genders", null);
        } else {
            setParam("genders", genders.join(","));
        }
    }

    function setVisibleTypes(types: ArtistType[]) {
        if (types.length === allTypes.length) {
            setParam("types", null);
        } else {
            setParam("types", types.join(","));
        }
    }

    function setShowDisbanded(showDisbanded: boolean) {
        if (showDisbanded) {
            setParam("disbanded", "1");
        } else {
            setParam("disbanded", null);
        }
    }

    function setShowMusicOnly(showMusicOnly: boolean) {
        if (showMusicOnly) {
            setParam("musicOnly", "1");
        } else {
            setParam("musicOnly", null);
        }
    }

    return {
        visibleGenders: readVisible(searchParams.get("genders"), allGenders),
        visibleTypes: readVisible(searchParams.get("types"), allTypes),
        showDisbanded: searchParams.get("disbanded") === "1",
        showMusicOnly: searchParams.get("musicOnly") === "1",
        setVisibleGenders,
        setVisibleTypes,
        setShowDisbanded,
        setShowMusicOnly,
    };
}
