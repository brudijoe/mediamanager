import type { ReactNode } from "react";

type PageHeaderProps = {
    title: string;
    description?: ReactNode;
    /** The page's main action, usually a small button on the right. */
    action?: ReactNode;
};

/** The same title row on every page: title and description left, action right. */
export function PageHeader({ title, description, action }: PageHeaderProps) {
    return (
        <div className="flex items-center justify-between gap-4">
            {/* min-w-0 lets long titles wrap on small screens instead of pushing the button off-screen. */}
            <div className="min-w-0 space-y-1">
                <h1 className="text-2xl font-bold tracking-tight break-words sm:text-3xl">{title}</h1>
                {description && <p className="text-muted-foreground">{description}</p>}
            </div>
            {action && <div className="shrink-0">{action}</div>}
        </div>
    );
}
