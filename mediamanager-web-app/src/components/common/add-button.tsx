import type { ComponentProps } from "react";
import { Plus } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

type AddButtonProps = ComponentProps<typeof Button> & {
    /** Visible from `sm` up; on phones it is only read by screen readers. */
    label: string;
};

/**
 * "+ Add …" main action of a toolbar. On phones it shows only the "+" icon,
 * so it fits in the same row as the rest of the toolbar instead of wrapping below it.
 */
export function AddButton({ label, className, ...props }: AddButtonProps) {
    return (
        <Button size="sm" className={cn("w-7 px-0 sm:w-auto sm:px-2.5", className)} {...props}>
            <Plus aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">{label}</span>
        </Button>
    );
}
