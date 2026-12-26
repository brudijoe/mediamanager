import { ARTIST_GENDER_ITEMS, type ArtistGender } from "@/lib/artist-gender";
import { ARTIST_TYPE_ITEMS, type ArtistType } from "@/lib/artist-type";
import { readVisible, useUrlParams, visibleToParam } from "./url-params";

const allGenders = ARTIST_GENDER_ITEMS.map((gender) => gender.value);
const allTypes = ARTIST_TYPE_ITEMS.map((type) => type.value);

/**
 * The filters of the artists page. They live in the URL (?genders=female&types=group,band&disbanded=1&musicOnly=1),
 * so "Back" from an artist brings them back. Default values are left out, so the link stays short.
 */
export function useArtistFilterParams() {
    const { searchParams, setParam } = useUrlParams();

    function setVisibleGenders(genders: ArtistGender[]) {
        setParam("genders", visibleToParam(genders, allGenders));
    }

    function setVisibleTypes(types: ArtistType[]) {
        setParam("types", visibleToParam(types, allTypes));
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
