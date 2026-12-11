/**
 * Controls on a video thumbnail, like in YouTube's player: 40px high on a see-through dark
 * background, so they stay readable on bright thumbnails, with larger icons than elsewhere.
 */
// The `dark:` prefixes are needed: shadcn's outline button and select set their background
// with `dark:`, and `cn()` only replaces a class that has the same prefix.
// The icon size uses the same selector as shadcn's button and select, so `cn()` replaces their
// default (16px, or 14px for `size="sm"`). Icons with their own `size-*` class keep it.
export const playerControlClassName =
    "h-10 dark:bg-player-control dark:hover:bg-player-control-hover [&_svg:not([class*='size-'])]:size-6";
