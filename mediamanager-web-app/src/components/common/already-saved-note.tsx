import type { ReactNode } from "react";
import { Link } from "react-router";
import { InfoAlert } from "@/components/common/info-alert";
import { Button, buttonVariants } from "@/components/ui/button";

type AlreadySavedNoteProps = {
    /** What is saved already, e.g. "video": "This video is already saved." with "Go to video". */
    thing: string;
    /** Where it is, e.g. "It is in To-Watch." */
    children?: ReactNode;
    /** Its page, for "Go to …". */
    to?: string;
    /** Without a page: shows it on the current page instead ("Show …"), e.g. its card. */
    onShow?: () => void;
    /** Another text for the `onShow` button, when it does more than show the item. */
    showLabel?: string;
};

/**
 * Shown instead of a dead-end error when something cannot be added because it is saved
 * already: says where it is and leads there. An info note, because nothing is broken.
 */
export function AlreadySavedNote({ thing, children, to, onShow, showLabel }: AlreadySavedNoteProps) {
    let action = null;
    if (to) {
        // A styled link, not a Button: Base UI would give it the role "button".
        action = <Link to={to} className={buttonVariants({ size: "sm" })}>Go to {thing}</Link>;
    } else if (onShow) {
        action = <Button type="button" size="sm" onClick={onShow}>{showLabel ?? `Show ${thing}`}</Button>;
    }

    return (
        <InfoAlert title={`This ${thing} is already saved.`} action={action}>
            {children}
        </InfoAlert>
    );
}
