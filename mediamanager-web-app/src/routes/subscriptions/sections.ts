/** The parts of the app a channel can belong to, in the order of the header: sections of the page and choices of "Filters". */
export const SECTIONS = [
    { value: "artists", label: "Artists" },
    { value: "entertainment", label: "Entertainment" },
] as const;

export type Section = (typeof SECTIONS)[number]["value"];
