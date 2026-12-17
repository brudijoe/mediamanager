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
        // min-h-8: as high as a search field, so the first row of every page has the same height
        // (with or without a search, filters or action) and the content does not jump between pages.
        <Breadcrumb className="flex min-h-8 min-w-0 items-center">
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
