import type { ComponentProps } from "react";
import { Undo2 } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

type UndoIconButtonProps = Omit<ComponentProps<typeof Button>, "children" | "variant" | "size"> & {
    /** Names the button for screen readers, e.g. "Undo delete". Not a tooltip: the extension has none. */
    label: string;
};

/**
 * Takes back the last change: the same icon everywhere in the app and the extension, right next to
 * the control that made the change. Shown only while there is something to undo.
 */
export function UndoIconButton({ label, className, ...props }: UndoIconButtonProps) {
    return (
        <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={cn("text-muted-foreground", className)}
            aria-label={label}
            {...props}
        >
            <Undo2 aria-hidden="true" />
        </Button>
    );
}
