import type { ComponentProps } from "react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";

/** A badge for a name of any length: a long one wraps inside it instead of being cut off or widening the page. */
export function WrappingBadge({ className, children, ...props }: ComponentProps<typeof Badge>) {
    return (
        // py-px: one line stays 20px high, like every other badge.
        <Badge className={cn("h-auto max-w-full shrink py-px whitespace-normal", className)} {...props}>
            <span className="min-w-0 break-words">{children}</span>
        </Badge>
    );
}
