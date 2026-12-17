import { DetailBreadcrumb, type BreadcrumbParent } from "@/components/layout/detail-breadcrumb";

type ArtistSectionHeaderProps = {
    /** The pages above, e.g. `artistBreadcrumbParents(name)`. */
    parents: BreadcrumbParent[];
    /** Name of this page in the breadcrumb, e.g. "Videos" or "2026". */
    current: string;
    /** Heading for screen readers, e.g. "tripleS videos from 2026". */
    title: string;
};

/**
 * Top of a section page of an artist (videos, music, a year, …): the breadcrumb, which already
 * names the page, so the heading is only for screen readers and the content stays high.
 */
export function ArtistSectionHeader({ parents, current, title }: ArtistSectionHeaderProps) {
    return (
        // One wrapper, so the page's space-y-6 adds no gap above the breadcrumb for the hidden title.
        <div>
            <h1 className="sr-only">{title}</h1>
            <DetailBreadcrumb parents={parents} current={current} />
        </div>
    );
}
