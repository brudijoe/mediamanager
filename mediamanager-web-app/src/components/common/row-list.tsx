import type { ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "cn";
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

/**
 * Rows of a `RowList` that belong together, e.g. the episodes of a series, in one frame. The frame is an
 * outline, which takes no room: pictures and ratings stay in line with the rows outside it.
 */
export function FramedRows({ label, children }: RowListProps) {
    return (
        // The frame replaces the lines above (see LinkRow) and below it.
        <li data-framed className="my-1 rounded-sm border-b-0 outline -outline-offset-1 outline-section-videos/45 first:mt-0 last:mb-0">
            <RowList label={label}>{children}</RowList>
        </li>
    );
}

type LinkRowProps = {
    to: string;
    /** Thumbnail or cover on the left. */
    picture: ReactNode;
    title: string;
    /** Parts of the info line (`MetaLine`), the rating first, so all ratings of a list sit below each other. */
    meta: Array<ReactNode | null | false>;
    /** Short text at the right edge, only on a wide screen, where that side is empty. */
    note?: ReactNode;
};

/** One row that opens a page as a whole: picture, title and a short info line. */
export function LinkRow({ to, picture, title, meta, note }: LinkRowProps) {
    return (
        <li className={cn(roundedRowClassName, "has-[+[data-framed]]:border-b-0")}>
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
                {note && <span className="hidden shrink-0 self-start text-muted-foreground lg:block">{note}</span>}
            </Link>
        </li>
    );
}
