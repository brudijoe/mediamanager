import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { Link } from "react-router";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
};

/**
 * Shown instead of a dead-end error when something cannot be added because it is saved
 * already: says where it is and leads there. An info note, because nothing is broken.
 */
export function AlreadySavedNote({ thing, children, to, onShow }: AlreadySavedNoteProps) {
    let action = null;
    if (to) {
        // A styled link, not a Button: Base UI would give it the role "button".
        action = <Link to={to} className={buttonVariants({ size: "sm" })}>Go to {thing}</Link>;
    } else if (onShow) {
        action = <Button type="button" size="sm" onClick={onShow}>Show {thing}</Button>;
    }

    return (
        <Alert role="note">
            <Info />
            <AlertTitle>This {thing} is already saved.</AlertTitle>
            {children && <AlertDescription>{children}</AlertDescription>}
            {action && <div className="col-start-2 mt-2">{action}</div>}
        </Alert>
    );
}
