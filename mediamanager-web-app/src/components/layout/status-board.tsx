import { useId, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";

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
    count: number;
    children: ReactNode;
};

/** One column of the `StatusBoard`, headed by its status and how many items it has. */
export function StatusSection({ title, count, children }: StatusSectionProps) {
    const headingId = useId();

    return (
        <section aria-labelledby={headingId} className="min-w-0 space-y-3">
            <h2 id={headingId} className="flex items-center gap-2 text-xl font-semibold">
                {title} <Badge variant="secondary">{count}</Badge>
            </h2>
            {children}
        </section>
    );
}
