import type { ReactNode } from "react";
import { cn } from "cn";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type QueueCardProps = {
    testId: string;
    /** Small line above the title: the channel or the artist. */
    subtitle: ReactNode;
    title: string;
    /** The thumbnail (as wide as the card) or the cover (160px, centered). */
    media: ReactNode;
    status: ReactNode;
    deleteButton: ReactNode;
    /** Errors and dialogs that belong to the card. */
    children?: ReactNode;
};

/**
 * Card for the To-Watch and To-Listen columns. Both use this one layout, so they only
 * differ in their picture (16:9 thumbnail or square cover): names on top, the picture
 * below, and status and delete at the bottom, like the cards in progress.
 */
export function QueueCard({ testId, subtitle, title, media, status, deleteButton, children }: QueueCardProps) {
    return (
        <Card data-testid={testId} className="gap-3 p-3">
            <div className="min-w-0">
                <p className="break-words text-sm text-muted-foreground">{subtitle}</p>
                {/* Never cut off: the column has room, and the whole title tells videos apart. */}
                <h3 className="font-semibold leading-snug [overflow-wrap:anywhere]">{title}</h3>
            </div>
            {media}
            <div className="flex items-center gap-2">
                {status}
                <div className="ml-auto">{deleteButton}</div>
            </div>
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
