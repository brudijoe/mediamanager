import type { ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

type DetailButtonProps = {
    title: string;
    /** What is set, shown after the title, e.g. the member count or the rating's badge. */
    summary?: ReactNode;
    /** Read out after the title; the row has no room to show "(required)". */
    required?: boolean;
    /** The detail is missing after a save attempt: the button turns red. */
    invalid?: boolean;
    open: boolean;
    /** The id of the detail's content below the row. */
    controls: string;
    onClick: () => void;
};

/**
 * One video detail in the row of details: the row keeps the overlay low and
 * narrow while the user watches, and only the opened detail shows below it.
 */
export function DetailButton({ title, summary, required = false, invalid = false, open, controls, onClick }: DetailButtonProps) {
    let chevron = <ChevronDown data-icon="inline-end" />;
    if (open) {
        chevron = <ChevronUp data-icon="inline-end" />;
    }
    let variant: "secondary" | "ghost" = "ghost";
    if (open) {
        variant = "secondary";
    }
    return (
        <Button
            type="button"
            size="sm"
            variant={variant}
            aria-expanded={open}
            aria-controls={controls}
            className={cn(invalid && "text-destructive")}
            onClick={onClick}
        >
            <span className="font-medium">{title}</span>
            {/* Screen readers would join the spans to "Members0"; the flex row does not show it. */}
            {" "}
            {summary !== undefined && <span className="flex items-center font-normal text-muted-foreground">{summary}</span>}
            {required && <span className="sr-only"> (required)</span>}
            {chevron}
        </Button>
    );
}
