import type { ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

type PanelToggleProps = {
    title: string;
    /** Shown after the title, e.g. "Highlights (3)": the header has no room for it elsewhere. */
    count?: number;
    /** Before the title, e.g. the camera of "Video" or the star of "Highlights". */
    icon?: ReactNode;
    open: boolean;
    onClick: () => void;
};

/**
 * Opens one of the overlay's panels below the row of toggles. A button of the
 * default height instead of a CollapsibleBox card, so the panels take little
 * room above the scenes.
 */
export function PanelToggle({ title, count, icon, open, onClick }: PanelToggleProps) {
    let chevron = <ChevronDown data-icon="inline-end" />;
    if (open) {
        chevron = <ChevronUp data-icon="inline-end" />;
    }
    let label = title;
    if (count !== undefined) {
        label = `${title} (${count})`;
    }
    return (
        <Button
            type="button"
            variant="outline"
            // The open panel has the background of an edited highlight. Closed without one:
            // the outline button's own is almost the same.
            className={cn(open ? "bg-muted/50 aria-expanded:bg-muted/50 dark:bg-muted/50" : "bg-transparent dark:bg-transparent")}
            aria-expanded={open}
            onClick={onClick}
        >
            {icon}
            {label}
            {chevron}
        </Button>
    );
}
