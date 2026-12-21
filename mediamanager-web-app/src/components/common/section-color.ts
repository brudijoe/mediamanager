/**
 * One color per kind of content, the same everywhere: videos red, highlights yellow (the star),
 * music teal, channels blue, members violet, related artists pink. Videos, music and members
 * (artists) take the logo's colors. Tokens `--section-*` in theme.css.
 */
export type SectionColor = "videos" | "highlights" | "music" | "channels" | "members" | "related";

/**
 * An icon in its color on a circle of the same color at 15 %, so both always match
 * (section cards, empty states). Full class names, so Tailwind finds them.
 */
export const sectionIconClassNames: Record<SectionColor, string> = {
    videos: "bg-section-videos/15 text-section-videos",
    highlights: "bg-section-highlights/15 text-section-highlights",
    music: "bg-section-music/15 text-section-music",
    channels: "bg-section-channels/15 text-section-channels",
    members: "bg-section-members/15 text-section-members",
    related: "bg-section-related/15 text-section-related",
};
