import type { ComponentProps } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";

type EditIconButtonProps = Omit<ComponentProps<typeof Button>, "children"> & {
    /** What is edited, e.g. "album": the button is named "Edit album". */
    thing: string;
    /** Name of the button; defaults to "Edit album". A list names the item, e.g. "Edit highlight Intro". */
    label?: string;
};

/**
 * The pencil icon left of the trash icon at the bottom right of a card in a list; for the thing a whole
 * page is about see `EditButton`. Other props are passed
 * on, so it works as a dialog trigger (`render={<EditIconButton thing="album" />}`).
 */
export function EditIconButton({ thing, label, ...props }: EditIconButtonProps) {
    return (
        <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={label ?? `Edit ${thing}`}
            title={`Edit ${thing}`}
            {...props}
        >
            <Pencil aria-hidden="true" />
        </Button>
    );
}
