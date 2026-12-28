import type { ComponentProps } from "react";
import { Pencil } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

type EditButtonProps = Omit<ComponentProps<typeof Button>, "children"> & {
    /** What the page shows, e.g. "album": the button is named "Edit album". */
    thing: string;
};

/**
 * "Edit" right of the breadcrumb, for the thing the whole page is about. On phones it shows only the
 * icon, like `FiltersButton`. Other props are passed on, so it works as a dialog trigger.
 */
export function EditButton({ thing, className, ...props }: EditButtonProps) {
    return (
        <Button
            type="button"
            variant="outline"
            aria-label={`Edit ${thing}`}
            title={`Edit ${thing}`}
            className={cn("w-8 px-0 sm:w-auto sm:px-2.5", className)}
            {...props}
        >
            <Pencil aria-hidden="true" />
            <span className="hidden sm:inline">Edit</span>
        </Button>
    );
}
