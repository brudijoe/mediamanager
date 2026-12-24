import type { ReactNode } from "react";
import { Link } from "react-router";
import { ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";

type LinkBoxProps = {
    title: string;
    /** Short info next to the title, e.g. "3 videos", or a `MetaLine` with a rating. */
    meta: ReactNode;
    to: string;
    /** Accessible name of the link, e.g. "2026 videos (3)". */
    label: string;
};

/**
 * A card that opens another page, e.g. the videos of one year. Looks like `CollapsibleBox`,
 * with an arrow instead of the chevron, so a list can mix both and still look the same.
 */
export function LinkBox({ title, meta, to, label }: LinkBoxProps) {
    return (
        <Card className="gap-0 py-0">
            <Link
                to={to}
                aria-label={label}
                className="flex w-full items-center justify-between gap-3 rounded-xl p-4 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
                {/* Same title + meta layout as CollapsibleBox. */}
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                    <span className="font-semibold break-words">{title}</span>
                    <span className="text-sm text-muted-foreground">{meta}</span>
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            </Link>
        </Card>
    );
}
