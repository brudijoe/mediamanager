import type { ReactNode } from "react";
import { Link } from "react-router";
import { MetaLine } from "@/components/common/meta-line";
import { roundedRowClassName } from "@/components/common/rounded-rows";

type RowListProps = {
    /** Names the list for screen readers, e.g. "tripleS videos from 2026". */
    label: string;
    /** The rows, as `LinkRow`s. */
    children: ReactNode;
};

/**
 * A list of short rows with a line between them, like a table: an artist's videos, highlights,
 * releases and songs. Sits in a `Card` with `p-2` or in a `CollapsibleBox`; each row has 8px of its own.
 */
export function RowList({ label, children }: RowListProps) {
    return <ul aria-label={label} className="divide-y">{children}</ul>;
}

type LinkRowProps = {
    to: string;
    /** Thumbnail or cover on the left. */
    picture: ReactNode;
    title: string;
    /** Parts of the info line (`MetaLine`), the rating first, so all ratings of a list sit below each other. */
    meta: Array<ReactNode | null | false>;
};

/** One row that opens a page as a whole: picture, title and a short info line. */
export function LinkRow({ to, picture, title, meta }: LinkRowProps) {
    return (
        <li className={roundedRowClassName}>
            <Link
                to={to}
                className="flex items-center gap-3 rounded-[inherit] p-2 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
                {picture}
                <span className="min-w-0 flex-1">
                    <span className="block break-words font-semibold leading-snug">{title}</span>
                    {/* The room keeps a badge in the line from touching the title. */}
                    <span className="mt-1 block"><MetaLine items={meta} /></span>
                </span>
            </Link>
        </li>
    );
}
