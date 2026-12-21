import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

type DetailButtonProps = {
    title: string;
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
 * Only the name: every detail is optional, so what is set is seen when it opens.
 */
export function DetailButton({ title, invalid = false, open, controls, onClick }: DetailButtonProps) {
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
            {chevron}
        </Button>
    );
}
