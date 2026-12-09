export const GITHUB_URL = "https://github.com/brudijoe/mediamanager";

// Keywords are used by videos and artists, but rarely, so they sit next to the utilities, not in the main navigation.
export const KEYWORDS_PATH = "/keywords";

export const MAIN_CATEGORIES = [
  { label: "Videos", href: "/videos" },
  { label: "Artists", href: "/artists" },
  { label: "Music", href: "/music" },
  // "Entertainment" is hidden until that page is built: it is still a placeholder,
  // and without it the header fits on small phones. The /entertainment route still exists.
] as const;
