import { Music, Users, Video } from "lucide-react";

export const GITHUB_URL = "https://github.com/brudijoe/mediamanager";

// Keywords are used by videos and artists, but rarely, so they sit next to the utilities, not in the main navigation.
export const KEYWORDS_PATH = "/keywords";

// Only for development (how much the tests cover), so it sits with the utilities too.
export const COVERAGE_PATH = "/coverage";

// The same icons as the sections on an artist's page, so a page looks the same everywhere.
// Videos and Music look alike (in progress and queue side by side), so they sit next to each
// other; Artists links to both and comes last.
export const MAIN_CATEGORIES = [
  { label: "Videos", href: "/videos", icon: Video },
  { label: "Music", href: "/music", icon: Music },
  { label: "Artists", href: "/artists", icon: Users },
  // "Entertainment" is hidden until that page is built: it is still a placeholder,
  // and without it the header fits on small phones. The /entertainment route still exists.
] as const;
