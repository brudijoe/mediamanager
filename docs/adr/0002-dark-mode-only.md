# 0002: Dark mode only

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

The app has always been used in dark mode. Keeping light-mode color values
means every new color token needs two values that nobody looks at.

## Decision

The app always runs in dark mode (`class="dark"` on `<html>` in `index.html`)
and will not get a light mode. Color tokens live only in the `.dark` block of
`src/index.css`; `:root` holds only `--radius`.

## Consequences

- A new color is one token in `.dark`, not two.
- No theme switch, no `prefers-color-scheme` handling.
- `theme-color` in `index.html` matches the dark background (`#0a0a0a`).
- Adding a light mode later means defining every token again for `:root`.
