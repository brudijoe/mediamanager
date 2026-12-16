import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/**
 * Tells the user that something is missing and what to do about it.
 * Amber with the same icon as "Subtitle check unavailable", so it reads as "needs attention".
 * `action` is a button or link that does the fix right away, e.g. "Open on YouTube".
 */
export function WarningAlert({
    title,
    children,
    action,
}: {
    title: string;
    children?: ReactNode;
    action?: ReactNode;
}) {
    return (
        // A hint that is there from the start, not a sudden error: "note" instead of Alert's "alert".
        <Alert role="note" className="text-warning">
            <CircleAlert />
            <AlertTitle>{title}</AlertTitle>
            {children && <AlertDescription>{children}</AlertDescription>}
            {/* Below the text, not shadcn's AlertAction in the corner, so long titles keep the full width on phones.
                Neutral text, so the action reads as a button and not as part of the amber warning. */}
            {action && <div className="col-start-2 mt-2 text-foreground">{action}</div>}
        </Alert>
    );
}
