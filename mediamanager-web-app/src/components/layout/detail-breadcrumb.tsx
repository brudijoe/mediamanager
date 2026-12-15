import { Fragment, type ReactNode } from "react";
import { Link } from "react-router";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

export type BreadcrumbParent = {
    label: string;
    to: string;
};

type DetailBreadcrumbProps = {
    /** The pages above this one, from the top, e.g. "Artists" and the artist. */
    parents: BreadcrumbParent[];
    /** Name of this page, shown last and not linked. */
    current: string;
    /** The page's main action, e.g. "Edit artist". Sits on the right. */
    action?: ReactNode;
};

/**
 * First row of every detail page: where the page sits, and its main action on the right.
 * It replaces the hand-made "back to the artist" links, so all detail pages lead back the same way.
 */
export function DetailBreadcrumb({ parents, current, action }: DetailBreadcrumbProps) {
    return (
        <div className="flex items-center justify-between gap-4">
            {/* min-w-0 lets a long trail wrap on small screens instead of pushing the button off-screen. */}
            <Breadcrumb className="min-w-0">
                <BreadcrumbList>
                    {parents.map((parent) => (
                        // The label too: "Videos" leads to the same URL as the artist, because it is the default tab.
                        <Fragment key={`${parent.label}|${parent.to}`}>
                            <BreadcrumbItem>
                                <BreadcrumbLink render={<Link to={parent.to} />}>{parent.label}</BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator />
                        </Fragment>
                    ))}
                    <BreadcrumbItem>
                        <BreadcrumbPage>{current}</BreadcrumbPage>
                    </BreadcrumbItem>
                </BreadcrumbList>
            </Breadcrumb>
            {action && <div className="shrink-0">{action}</div>}
        </div>
    );
}
