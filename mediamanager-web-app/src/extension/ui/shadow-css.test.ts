import { describe, expect, it } from "vitest";
import { prepareShadowCss } from "./shadow-css";

describe("prepareShadowCss", () => {
    it("turns rem into pixels, because YouTube's root font size is 10px", () => {
        const { shadowCss } = prepareShadowCss(".p-2{padding:calc(var(--spacing)*2)}:host{--spacing:.25rem;--text-sm:0.875rem}");

        expect(shadowCss).toBe(".p-2{padding:calc(var(--spacing)*2)}:host{--spacing:4px;--text-sm:14px}");
    });

    it("moves fonts and registered properties to the document, where they work", () => {
        const { shadowCss, documentCss } = prepareShadowCss(
            "@property --tw-shadow{syntax:\"*\";inherits:false;initial-value:0 0 #0000}"
            + "@font-face{font-family:Geist Variable;src:url(data:font/woff2;base64,AA)}"
            + ".shadow{box-shadow:var(--tw-shadow)}",
        );

        expect(shadowCss).toBe(".shadow{box-shadow:var(--tw-shadow)}");
        expect(documentCss).toContain("@property --tw-shadow");
        expect(documentCss).toContain("@font-face{font-family:Geist Variable");
    });

    it("applies variables on :root to the shadow root", () => {
        expect(prepareShadowCss(":root{--radius:10px}").shadowCss).toBe(":host{--radius:10px}");
    });
});
