import type { ComponentProps } from "react";
import { ListFilter } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

/**
 * Opens the "Filters" menu of a toolbar; pass it to `DropdownMenuTrigger`. On phones it shows only the
 * icon, like `AddButton`, so heading, search and buttons fit in one row.
 */
export function FiltersButton({ className, ...props }: ComponentProps<typeof Button>) {
    return (
        <Button type="button" variant="outline" title="Filters" className={cn("w-8 px-0 sm:w-auto sm:px-2.5", className)} {...props}>
            <ListFilter aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Filters</span>
        </Button>
    );
}
