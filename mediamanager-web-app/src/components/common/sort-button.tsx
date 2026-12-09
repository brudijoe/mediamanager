import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";

export type SortDirection = "asc" | "desc";

type SortButtonProps = {
    label: string;
    /** Current direction, or null when the table is sorted by another column. */
    direction: SortDirection | null;
    /** What a click does next; used for the screen reader label. */
    nextDirection: SortDirection;
    onClick: () => void;
};

/** Column header button that sorts a table, e.g. "Rating" with an arrow. */
export function SortButton({ label, direction, nextDirection, onClick }: SortButtonProps) {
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
            size="sm"
            // -ml-2 lines the label up with the cell text below it.
            className="-ml-2 h-8"
            aria-label={`Sort by ${label.toLowerCase()} ${nextLabel}`}
            onClick={onClick}
        >
            {label}
            <SortIcon aria-hidden="true" />
        </Button>
    );
}
