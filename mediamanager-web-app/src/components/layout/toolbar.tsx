import type { ReactNode } from "react";

type ToolbarProps = {
    /** On the left: a heading (`ToolbarHeading`), a search field, both, or the breadcrumb. */
    children?: ReactNode;
    /** The "Filters" menu. Always the last item on the right, so it is in the same place on every page. */
    filters?: ReactNode;
    /** The page's main action, e.g. an "Add …" button. Sits left of "Filters". */
    action?: ReactNode;
};

/**
 * One row with a heading, a search or the breadcrumb on the left and the main action plus filters on the right.
 * Every page uses the same order, so users always find them in the same place.
 */
export function Toolbar({ children, filters, action }: ToolbarProps) {
    const hasRightSide = Boolean(filters) || Boolean(action);

    return (
        // flex-wrap moves the right side below the left one when a small screen has no room for both.
        <div className="flex flex-wrap items-center justify-between gap-3">
            {children}
            {/* ml-auto keeps action and filters on the right, also when there is nothing on the left. */}
            {hasRightSide && (
                <div className="ml-auto flex items-center gap-2">
                    {action}
                    {filters}
                </div>
            )}
        </div>
    );
}
