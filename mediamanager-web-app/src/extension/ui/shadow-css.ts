// YouTube sets the page's root font size to 10px, so Tailwind's rem sizes would
// shrink to 62.5 %. The app is built for the browser's 16px.
const ROOT_FONT_SIZE = 16;

// Rules that only work in the page's own document, not in a shadow root.
const DOCUMENT_ONLY_RULES = /@(?:property|font-face)\s*[^{]*\{[^}]*\}/g;

type ShadowCss = {
    /** Goes into the overlay's shadow root. */
    shadowCss: string;
    /** Goes into YouTube's document: the fonts and Tailwind's registered properties. */
    documentCss: string;
};

/** Turns the app's Tailwind CSS into CSS for a shadow root inside YouTube's page. */
export function prepareShadowCss(css: string): ShadowCss {
    const withPixels = css.replace(/(-?\d*\.?\d+)rem\b/g, (_match, value: string) => `${Number(value) * ROOT_FONT_SIZE}px`);
    const documentCss = (withPixels.match(DOCUMENT_ONLY_RULES) ?? []).join("\n");
    const shadowCss = withPixels
        .replace(DOCUMENT_ONLY_RULES, "")
        // Theme variables on :root reach a shadow root only through :host.
        .replace(/:root\b/g, ":host");
    return { shadowCss, documentCss };
}
