import type { BreadcrumbParent } from "@/components/layout/detail-breadcrumb";
import { artistPath } from "@/lib/slug";

/** "Artists › <artist>": the start of the breadcrumb on every page below an artist. */
export function artistBreadcrumbParents(artistName: string): BreadcrumbParent[] {
    return [
        { label: "Artists", to: "/artists" },
        { label: artistName, to: artistPath(artistName) },
    ];
}
