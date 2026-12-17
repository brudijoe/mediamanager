import type { ReactNode } from "react";

type ToolbarProps = {
    /** A search field or the breadcrumb, on the left. */
    children?: ReactNode;
    /** The "Filters" menu. Sits on the right, before the action. */
    filters?: ReactNode;
    /** The page's main action, e.g. an "Add …" button. Always the last item on the right. */
    action?: ReactNode;
};

/**
 * One row with a search (or the breadcrumb) on the left and filters plus the main action on the right.
 * Every page uses the same order, so users always find them in the same place.
 */
export function Toolbar({ children, filters, action }: ToolbarProps) {
    const hasRightSide = Boolean(filters) || Boolean(action);

    return (
        // flex-wrap moves the right side below the left one when a small screen has no room for both.
        <div className="flex flex-wrap items-center justify-between gap-3">
            {children}
            {/* ml-auto keeps filters and action on the right, also when there is nothing on the left. */}
            {hasRightSide && (
                <div className="ml-auto flex items-center gap-2">
                    {filters}
                    {action}
                </div>
            )}
        </div>
    );
}
