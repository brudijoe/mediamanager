import type { ReactNode } from "react";

type PageHeaderProps = {
    title: string;
    /** The page's main action, usually a small button on the right. */
    action?: ReactNode;
};

/** The same title row on every page: title left, action right. */
export function PageHeader({ title, action }: PageHeaderProps) {
    return (
        <div className="flex items-center justify-between gap-4">
            {/* min-w-0 lets long titles wrap on small screens instead of pushing the button off-screen. */}
            <h1 className="min-w-0 text-2xl font-bold tracking-tight break-words sm:text-3xl">{title}</h1>
            {action && <div className="shrink-0">{action}</div>}
        </div>
    );
}
