import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

export type SortDirection = "asc" | "desc";

type SortButtonProps = {
    label: string;
    /** Current direction, or null when the table is sorted by another column. */
    direction: SortDirection | null;
    /** What a click does next; used for the screen reader label. */
    nextDirection: SortDirection;
    onClick: () => void;
    /** For a centered column, whose numbers sit below the middle of the label. */
    centered?: boolean;
};

/** Column header button that sorts a table, e.g. "Rating" with an arrow. */
export function SortButton({ label, direction, nextDirection, onClick, centered = false }: SortButtonProps) {
    let SortIcon = ArrowUpDown;
    if (direction === "asc") {
        SortIcon = ArrowUp;
    } else if (direction === "desc") {
        SortIcon = ArrowDown;
    }

    let nextLabel = "ascending";
    if (nextDirection === "desc") {
        nextLabel = "descending";
    }

    return (
        <Button
            type="button"
            variant="ghost"
            // Takes back the button's padding (10px) and border (1px), so the label starts where the cell text below it does.
            className={cn(!centered && "-ml-[11px]")}
            aria-label={`Sort by ${label.toLowerCase()} ${nextLabel}`}
            onClick={onClick}
        >
            {label}
            <SortIcon aria-hidden="true" />
        </Button>
    );
}
