import { Repeat } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";

/** Like medals: once bronze, twice silver, three times or more gold. */
function medalClassName(count: number): string {
    if (count === 1) {
        return "bg-medal-bronze/15 text-medal-bronze";
    }
    if (count === 2) {
        return "bg-medal-silver/15 text-medal-silver";
    }
    return "bg-medal-gold/15 text-medal-gold";
}

/**
 * How often a video was watched again (ADR 0039), e.g. "5x". Nothing without a rewatch: watching a
 * video once is the normal case. The icon tells it from the rating next to it.
 */
export function RewatchBadge({ count }: { count: number }) {
    if (count === 0) {
        return null;
    }
    let label = `Rewatched ${count} times`;
    if (count === 1) {
        label = "Rewatched once";
    }
    return (
        <Badge variant="secondary" className={cn("tabular-nums", medalClassName(count))} aria-label={label}>
            <Repeat aria-hidden="true" data-icon="inline-start" />
            {count}x
        </Badge>
    );
}
