import { SYSTEM_PATH } from "@/components/layout/header-links";
import { DetailBreadcrumb, type BreadcrumbParent } from "@/components/layout/detail-breadcrumb";

type SystemPageHeaderProps = {
    /** Name of this page in the breadcrumb, e.g. "Storage". */
    current: string;
    /** Heading for screen readers, e.g. "Storage". */
    title: string;
    /** Pages between System and this one, e.g. "Coverage" above a year. */
    parents?: BreadcrumbParent[];
};

/** Top of a page below System: the breadcrumb names it, so the heading is only for screen readers. */
export function SystemPageHeader({ current, title, parents = [] }: SystemPageHeaderProps) {
    return (
        // One wrapper, so the page's space-y-3 adds no gap for the hidden title.
        <div>
            <h1 className="sr-only">{title}</h1>
            <DetailBreadcrumb parents={[{ label: "System", to: SYSTEM_PATH }, ...parents]} current={current} />
        </div>
    );
}
