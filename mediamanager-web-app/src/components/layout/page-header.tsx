import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";

type PageHeaderProps = {
    title: string;
    /** How many items the page lists, shown as a badge like "Watching [3]". Left out while it loads. */
    count?: number;
    /** The page's main action, usually a small button on the right. */
    action?: ReactNode;
};

/**
 * Visible title row of a page that is not in the main navigation and has no pages below it (keywords):
 * on a phone it is only in the menu, so the title says where the user is. It looks like the status
 * headings of Videos and Music and is a 32px first row like theirs, so the content starts at the
 * same height on every page.
 */
export function PageHeader({ title, count, action }: PageHeaderProps) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-3">
            {/* min-w-0 lets long titles wrap on small screens instead of pushing the button off-screen. */}
            <h1 className="flex min-h-8 min-w-0 items-center gap-2 text-xl font-semibold break-words">
                {/* The space keeps title and count apart for screen readers ("Keywords 24"). */}
                {title} {count !== undefined && <Badge variant="secondary">{count}</Badge>}
            </h1>
            {action && <div className="ml-auto shrink-0">{action}</div>}
        </div>
    );
}
