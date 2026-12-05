import type { ReactNode } from "react";

type ToolbarProps = {
    /** Usually the TabsList. */
    children?: ReactNode;
    /** The page's main action, e.g. an "Add …" button. Always sits on the right. */
    action?: ReactNode;
};

/** One row with tabs on the left and the main action on the right. */
export function Toolbar({ children, action }: ToolbarProps) {
    return (
        // flex-wrap moves the action below the tabs when a small screen has no room for both.
        <div className="flex flex-wrap items-center justify-between gap-3">
            {children}
            {/* ml-auto keeps the action on the right, also when there are no tabs. */}
            {action && <div className="ml-auto">{action}</div>}
        </div>
    );
}
