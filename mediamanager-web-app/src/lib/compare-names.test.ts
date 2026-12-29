import { describe, expect, it } from "vitest";
import { compareNames } from "./compare-names";

describe("compareNames", () => {
    it("sorts by name whatever its case", () => {
        expect(["tripleS", "aespa", "ARTMS", "NMIXX"].sort(compareNames)).toEqual(["aespa", "ARTMS", "NMIXX", "tripleS"]);
    });
});
