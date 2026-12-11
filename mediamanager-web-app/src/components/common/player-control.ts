/**
 * Controls on a video thumbnail, like in YouTube's player: 40px high on a see-through dark
 * background, so they stay readable on bright thumbnails.
 */
// The `dark:` prefixes are needed: shadcn's outline button and select set their background
// with `dark:`, and `cn()` only replaces a class that has the same prefix.
export const playerControlClassName =
    "h-10 dark:bg-player-control dark:hover:bg-player-control-hover";
