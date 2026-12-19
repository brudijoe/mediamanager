import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";

type PanelToggleProps = {
    title: string;
    open: boolean;
    onClick: () => void;
};

/**
 * Opens one of the overlay's panels below the row of toggles. A button of the
 * default height instead of a CollapsibleBox card, so the panels take little
 * room above the scenes.
 */
export function PanelToggle({ title, open, onClick }: PanelToggleProps) {
    let chevron = <ChevronDown data-icon="inline-end" />;
    if (open) {
        chevron = <ChevronUp data-icon="inline-end" />;
    }
    return (
        <Button type="button" variant="outline" aria-expanded={open} onClick={onClick}>
            {title}
            {chevron}
        </Button>
    );
}
