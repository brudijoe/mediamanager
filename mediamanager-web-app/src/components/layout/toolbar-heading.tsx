import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";

type ToolbarHeadingProps = {
    title: string;
    /** `h1` when it names the page, `h2` when it names a section of it. */
    as: "h1" | "h2";
    id?: string;
    /** Shown before the title in its content's color, e.g. the yellow star of "Highlights". */
    icon?: ReactNode;
    /** How many items are shown; left out while they load, and for a section of one thing ("Video"). */
    count?: number;
};

/** The heading with its count at the left of a `Toolbar`, e.g. "Artists 48", as high as a search field. */
export function ToolbarHeading({ title, as: Heading, id, icon, count }: ToolbarHeadingProps) {
    return (
        <Heading
            id={id}
            className="flex min-h-8 items-center gap-2 text-xl font-semibold"
        >
            {icon}
            {title}
            {/* The space only comes with the count, so screen readers say "Highlights 1", not
                "Highlights1"; a section of one thing ("Video") shows no count at all. */}
            {count !== undefined && <>{" "}<Badge variant="secondary">{count}</Badge></>}
        </Heading>
    );
}
