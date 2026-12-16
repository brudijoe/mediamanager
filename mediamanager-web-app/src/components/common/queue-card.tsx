import type { ReactNode } from "react";
import { cn } from "cn";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type QueueCardProps = {
    testId: string;
    /** Small line above the title: the channel or the artist. */
    subtitle: ReactNode;
    title: string;
    /** The thumbnail (as wide as the card) or the small cover with the album facts. */
    media: ReactNode;
    status: ReactNode;
    deleteButton: ReactNode;
    /** Errors and dialogs that belong to the card. */
    children?: ReactNode;
};

/**
 * Card for the To-Watch and To-Listen columns. Both use this one layout, so they only
 * differ in their picture (16:9 thumbnail, or a small cover with facts): names on top with delete
 * at the right, the picture below, and the status at the bottom.
 */
export function QueueCard({ testId, subtitle, title, media, status, deleteButton, children }: QueueCardProps) {
    return (
        <Card data-testid={testId} className="gap-3 p-3">
            <div>
                <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 break-words text-sm text-muted-foreground">{subtitle}</p>
                    {/* Top right, like on the cards in progress. The negative margins keep the
                        line as high as its text and put the icon at the corner. */}
                    <div className="-my-1 -mr-1 shrink-0">{deleteButton}</div>
                </div>
                {/* Never cut off: the column has room, and the whole title tells videos apart. */}
                <h3 className="font-semibold leading-snug [overflow-wrap:anywhere]">{title}</h3>
            </div>
            {media}
            <div>{status}</div>
            {children}
        </Card>
    );
}

/** Loading placeholder of a `QueueCard`; `mediaClassName` sizes the picture like the real one. */
export function QueueCardSkeleton({ mediaClassName }: { mediaClassName: string }) {
    return (
        <Card className="gap-3 p-3" aria-hidden="true">
            <div className="space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-4 w-2/3" />
            </div>
            <Skeleton className={cn("rounded-md", mediaClassName)} />
            <Skeleton className="h-7 w-28" />
        </Card>
    );
}
