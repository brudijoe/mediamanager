import type { ReactNode } from "react";
import { Info } from "lucide-react";

/**
 * A short hint with the icon of `InfoAlert`, but without its box: beside or below a control,
 * where the box would take too much room (most of all in the low extension overlay).
 */
export function InfoLine({ children }: { children: ReactNode }) {
    return (
        <p role="note" className="flex items-start gap-1.5 text-sm text-muted-foreground">
            {/* Centered on the first line, also when the text wraps. */}
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {children}
        </p>
    );
}
