import { useId, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Toolbar } from "./toolbar";

type StatusBoardProps = {
    /** What is in progress right now (Watching, Listening): the large cards. */
    current: ReactNode;
    /** What comes next (To-Watch, To-Listen): a narrow column of compact rows. */
    queue: ReactNode;
};

/**
 * Shows both statuses at once instead of tabs: there are only a few items in each,
 * so switching tabs was more work than seeing everything. On phones the queue sits
 * below; from `lg:` it becomes a 320px column on the right, so wide screens fill up.
 */
export function StatusBoard({ current, queue }: StatusBoardProps) {
    return (
        // items-start: each column keeps its own height. Otherwise a card that is a column itself
        // (the video page) would stretch to a long queue and end in empty space.
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            {current}
            {queue}
        </div>
    );
}

type StatusSectionProps = {
    title: string;
    /** Shown before the title in its content's color, e.g. the yellow star of "Highlights". */
    icon?: ReactNode;
    /** How many items it has; left out for a section of one thing, e.g. "Video" on the video page. */
    count?: number;
    /** The "Filters" menu, right of the heading. */
    filters?: ReactNode;
    children: ReactNode;
};

/** One column of the `StatusBoard`, or a whole page like the Overview, headed by its status and how many items it has. */
export function StatusSection({ title, icon, count, filters, children }: StatusSectionProps) {
    const headingId = useId();

    return (
        // The heading is the first row of the page: 32px high (min-h-8) and 12px above the content
        // (space-y-3), like the search of the artists page, so the first card starts at the same height.
        <section aria-labelledby={headingId} className="min-w-0 space-y-3">
            <Toolbar filters={filters}>
                <h2 id={headingId} className="flex min-h-8 items-center gap-2 text-xl font-semibold">
                    {icon}
                    {title}
                    {/* The space only comes with the count, so screen readers say "Highlights 1", not
                        "Highlights1"; a section of one thing ("Video") shows no count at all. */}
                    {count !== undefined && <>{" "}<Badge variant="secondary">{count}</Badge></>}
                </h2>
            </Toolbar>
            {children}
        </section>
    );
}

/** A `StatusSection` while it loads: the heading's place stays, so the cards do not jump down once loaded. */
export function StatusSectionSkeleton({ children }: { children: ReactNode }) {
    return (
        <div className="space-y-3">
            <Skeleton className="h-8 w-36" />
            {children}
        </div>
    );
}
