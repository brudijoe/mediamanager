import { Music, Users, Video } from "lucide-react";

export const GITHUB_URL = "https://github.com/brudijoe/mediamanager";

// Keywords are used by videos and artists, but rarely, so they sit next to the utilities, not in the main navigation.
export const KEYWORDS_PATH = "/keywords";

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
  // "Entertainment" is hidden until that page is built: it is still a placeholder,
  // and without it the header fits on small phones. The /entertainment route still exists.
] as const;
