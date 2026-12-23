import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

type InfoAlertProps = {
    title: string;
    children?: ReactNode;
    /** A button or link that leads on, e.g. "Go to video". */
    action?: ReactNode;
};

/**
 * Explains why something is the way it is, when nothing needs to be done.
 * If the user has to fix or add something, use `WarningAlert` instead.
 */
export function InfoAlert({ title, children, action }: InfoAlertProps) {
    return (
        // A hint, not a sudden error: "note" instead of Alert's "alert".
        <Alert role="note">
            <Info />
            <AlertTitle>{title}</AlertTitle>
            {children && <AlertDescription>{children}</AlertDescription>}
            {action && <div className="col-start-2 mt-2">{action}</div>}
        </Alert>
    );
}
