import type { SVGProps } from "react";

// Three overlapping circles: Videos (top), Artists (bottom left), Music (bottom right).
// The slight transparency lets the overlaps show where the areas meet.
// public/favicon.svg uses the same shape, keep both in sync.
export function AppLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...props}>
      <g fill="currentColor" opacity="0.85">
        <circle className="text-logo-videos" cx="16" cy="11" r="8.5" />
        <circle className="text-logo-artists" cx="11" cy="19.5" r="8.5" />
        <circle className="text-logo-music" cx="21" cy="19.5" r="8.5" />
      </g>
    </svg>
  );
}
