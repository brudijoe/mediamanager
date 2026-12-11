/**
 * Controls on a video thumbnail: a see-through dark background, like in YouTube's player,
 * so they stay readable on bright thumbnails.
 * Size and icons stay as the shadcn component sets them (e.g. `size="icon-sm"`), like
 * everywhere else in the app; only the background changes.
 */
// The `dark:` prefixes are needed: shadcn's outline button and select set their background
// with `dark:`, and `cn()` only replaces a class that has the same prefix.
// `h-7` matches the 28px of the buttons and is needed for the watch position, a plain <span>.
export const playerControlClassName =
    "h-7 dark:bg-player-control dark:hover:bg-player-control-hover";
