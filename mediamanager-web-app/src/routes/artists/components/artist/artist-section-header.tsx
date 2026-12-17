import type { ReactNode } from "react";
import { DetailBreadcrumb, type BreadcrumbParent } from "@/components/layout/detail-breadcrumb";
import { Toolbar } from "@/components/layout/toolbar";

type ArtistSectionHeaderProps = {
    /** The pages above, e.g. `artistBreadcrumbParents(name)`. */
    parents: BreadcrumbParent[];
    /** Name of this page in the breadcrumb, e.g. "Videos" or "2026". */
    current: string;
    /** Heading for screen readers, e.g. "tripleS videos from 2026". */
    title: string;
    /** The "Filters" menu, right of the breadcrumb, for a page without a search. */
    filters?: ReactNode;
    /** The page's main action, e.g. "Add YouTube channel": the last item on the right. */
    action?: ReactNode;
};

/**
 * Top of a section page of an artist (videos, music, a year, …): the breadcrumb, which already
 * names the page, so the heading is only for screen readers and the content stays high.
 * A page without a search puts its filters and action right of the breadcrumb instead of in a
 * toolbar row of its own; on a phone they move below it when there is no room.
 */
export function ArtistSectionHeader({ parents, current, title, filters, action }: ArtistSectionHeaderProps) {
    return (
        // One wrapper, so the page's space-y-3 adds no gap above the breadcrumb for the hidden title.
        <div>
            <h1 className="sr-only">{title}</h1>
            <Toolbar filters={filters} action={action}>
                <DetailBreadcrumb parents={parents} current={current} />
            </Toolbar>
        </div>
    );
}
