import type { ReactNode } from "react";

type DetailContentsProps = {
    /** The buttons above name it as what they open. */
    id: string;
    /** All details are closed: only the row of buttons is left. */
    closed: boolean;
    /** One `DetailContent` per button. */
    children: ReactNode;
};

/**
 * What the row of `DetailButton`s opens. All details lie in the same grid cell, so the overlay
 * is always as high as the highest one and does not jump when the user moves between them.
 * Closed details are hidden instead of removed, so e.g. "Undo new thumbnail" is still there later.
 */
export function DetailContents({ id, closed, children }: DetailContentsProps) {
    return (
        // Inset on the left only, under the buttons' labels; on the right the fields end where the row does.
        <div id={id} hidden={closed} className="grid grid-cols-1 pl-2 pt-0.5 pb-1">
            {children}
        </div>
    );
}

/** The content of one detail. A closed one keeps its room, but is hidden from the eye, the keyboard and screen readers. */
export function DetailContent({ open, children }: { open: boolean; children: ReactNode }) {
    return (
        <div
            // Only colors may fade: buttons and chips would also fade their visibility (transition-all),
            // so a closed detail would show for a moment over the opened one.
            className="col-start-1 row-start-1 min-w-0 [&_*]:transition-colors"
            style={{ visibility: open ? "visible" : "hidden" }}
        >
            {children}
        </div>
    );
}
