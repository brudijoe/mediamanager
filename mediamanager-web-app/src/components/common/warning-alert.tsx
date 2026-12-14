import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/**
 * Tells the user that something is missing and what to do about it.
 * Amber with the same icon as "Subtitle check unavailable", so it reads as "needs attention".
 */
export function WarningAlert({ title, children }: { title: string; children?: ReactNode }) {
    return (
        // A hint that is there from the start, not a sudden error: "note" instead of Alert's "alert".
        <Alert role="note" className="text-warning">
            <CircleAlert />
            <AlertTitle>{title}</AlertTitle>
            {children && <AlertDescription>{children}</AlertDescription>}
        </Alert>
    );
}
