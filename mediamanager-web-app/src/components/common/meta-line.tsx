import { Fragment, type ReactNode } from "react";

type MetaLineProps = {
    /** The parts in order. null, undefined, false and "" are left out, so optional parts need no extra check. */
    items: ReactNode[];
};

/**
 * A small muted info line like "11.10.2024 · 1 song skipped · [7.5]".
 * Like joining texts with " · ", but the parts may be elements such as a rating badge.
 */
export function MetaLine({ items }: MetaLineProps) {
    const shownItems = items.filter((item) => item !== null && item !== undefined && item !== false && item !== "");

    return (
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground">
            {shownItems.map((item, index) => (
                // The order never changes while shown, so the position is a stable key.
                <Fragment key={index}>
                    {index > 0 && <span aria-hidden="true">·</span>}
                    {/* min-w-0: a badge longer than the line breaks inside it. */}
                    <span className="inline-flex min-w-0 items-center gap-1">{item}</span>
                </Fragment>
            ))}
        </span>
    );
}
