import { ArrowDown, ArrowUp, ArrowUpDown, type LucideIcon } from "lucide-react";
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
    /** Takes the place of the label on phones, for a column too narrow for the word. */
    phoneIcon?: LucideIcon;
};

/** Column header button that sorts a table, e.g. "Rating" with an arrow. */
export function SortButton({ label, direction, nextDirection, onClick, centered = false, phoneIcon: PhoneIcon }: SortButtonProps) {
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
            className={cn("gap-0.5 sm:gap-1.5", !centered && "-ml-[11px]", PhoneIcon && "px-0.5 sm:px-2.5")}
            aria-label={`Sort by ${label.toLowerCase()} ${nextLabel}`}
            onClick={onClick}
        >
            {PhoneIcon && <PhoneIcon aria-hidden="true" className="sm:hidden" />}
            {PhoneIcon ? <span className="hidden sm:inline">{label}</span> : label}
            {/* Phones have only room for the arrow of the sorted column. */}
            <SortIcon aria-hidden="true" className={cn(direction === null && "hidden sm:block")} />
        </Button>
    );
}
