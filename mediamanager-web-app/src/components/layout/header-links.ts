import { Clapperboard, Music, Users, Video } from "lucide-react";

export const GITHUB_URL = "https://github.com/brudijoe/mediamanager";

// Tags (keywords, topics, moments) are used by videos and artists, but rarely, so they sit next to the utilities, not in the main navigation.
export const TAGS_PATH = "/tags";

// Facts for the developer (status, storage, the Pi, coverage, tests), not for daily use, so it
// sits with the utilities too. Its sections are in routes/system/system-paths.ts.
export const SYSTEM_PATH = "/system";

// The same icons as the sections on an artist's page, so a page looks the same everywhere.
// Videos and Music look alike (in progress and queue side by side), so they sit next to each
// other; Artists links to both and comes last.
export const MAIN_CATEGORIES = [
  // Each icon in its color of the logo, like the section cards; the active page sits on that color
  // at 15 %, like an icon on its circle. Full class names, so Tailwind finds them.
  { label: "Videos", href: "/videos", icon: Video, iconClassName: "text-logo-videos", activeClassName: "bg-logo-videos/15" },
  { label: "Music", href: "/music", icon: Music, iconClassName: "text-logo-music", activeClassName: "bg-logo-music/15" },
  { label: "Artists", href: "/artists", icon: Users, iconClassName: "text-logo-artists", activeClassName: "bg-logo-artists/15" },
] as const;

// A main page, too, but four do not fit a phone's header: there it is a row of the menu (ADR 0035).
export const ENTERTAINMENT_LINK = {
  label: "Entertainment",
  href: "/entertainment",
  icon: Clapperboard,
  iconClassName: "text-section-entertainment",
  activeClassName: "bg-section-entertainment/15",
} as const;
