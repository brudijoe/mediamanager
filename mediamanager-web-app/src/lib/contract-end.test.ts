import { addYears, subYears } from "date-fns";
import { describe, expect, it } from "vitest";
import { contractEndLabel } from "./contract-end";
import { formatGermanDate, toIsoDate } from "./format-date";

describe("contractEndLabel", () => {
    it("estimates 7 years after the debut", () => {
        const debut = subYears(new Date(), 2);
        const end = formatGermanDate(toIsoDate(addYears(debut, 7)));
        expect(contractEndLabel({ status: "active", debutDate: toIsoDate(debut) })).toBe(`est. ${end}`);
    });

    it("says that an artist who is active for longer has likely renewed", () => {
        expect(contractEndLabel({ status: "active", debutDate: "2015-10-20" })).toBe("est. 20.10.2022, likely renewed");
    });

    it("is empty for disbanded artists and without a debut date", () => {
        expect(contractEndLabel({ status: "disbanded", debutDate: "2018-10-29" })).toBeNull();
        expect(contractEndLabel({ status: "active", debutDate: null })).toBeNull();
    });
});
