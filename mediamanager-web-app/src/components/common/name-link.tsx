import type { ComponentProps } from "react";
import { Link } from "react-router";
import { cn } from "cn";

/**
 * A name that leads to its page, e.g. an artist's in a heading or a channel's on a card: it looks like
 * the text around it and is underlined under the mouse.
 */
export function NameLink({ className, ...props }: ComponentProps<typeof Link>) {
    return (
        <Link
            className={cn("rounded-md outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50", className)}
            {...props}
        />
    );
}
