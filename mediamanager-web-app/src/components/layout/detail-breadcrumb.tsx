import { Fragment } from "react";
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
};

/**
 * First row of every detail page: where the page sits. Edit and delete are in the page's card.
 * It replaces the hand-made "back to the artist" links, so all detail pages lead back the same way.
 */
export function DetailBreadcrumb({ parents, current }: DetailBreadcrumbProps) {
    return (
        // min-w-0 lets a long trail wrap on small screens instead of widening the page.
        <Breadcrumb className="min-w-0">
            <BreadcrumbList>
                {parents.map((parent) => (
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
    );
}
