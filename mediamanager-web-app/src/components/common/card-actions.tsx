import type { ReactNode } from "react";

type CardActionsProps = {
    /** What the user sets, e.g. the status select or the time of a highlight. */
    children?: ReactNode;
    /** What the user does with the item: edit, then delete as the last one. */
    actions?: ReactNode;
};

/**
 * Bottom row of a card: settings on the left, edit and delete on the right. Every card puts
 * them here, so the user always finds what they can change in the same place. Delete sits at
 * the far end, as far from the status as possible, so it is not hit by mistake.
 */
export function CardActions({ children, actions }: CardActionsProps) {
    return (
        <div className="flex flex-wrap items-center gap-2">
            {children}
            {/* -mr-1 puts the last icon at the corner, like the padding of the card. */}
            {actions && <div className="-mr-1 ml-auto flex items-center">{actions}</div>}
        </div>
    );
}
