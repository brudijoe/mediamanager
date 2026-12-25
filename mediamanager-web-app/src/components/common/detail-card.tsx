import { Children, type ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "cn";

type DetailMediaCardProps = {
    /** The page title, beside the picture. */
    title: string;
    /** Only for screen readers, when a row already shows it (a video's description). */
    titleHidden?: boolean;
    /** The picture. A video's thumbnail also carries the actions in its bar. */
    media: ReactNode;
    /** The rows, as DetailRow elements. */
    children: ReactNode;
    /** On a wide screen the rows go down beside the thumbnail, and the rest continues in a second column. */
    flowRows?: boolean;
    /** Icons at the bottom right of the card (edit, delete as the last one), when the picture does not carry them (e.g. a channel). */
    actions?: ReactNode;
    /** Below picture and facts, e.g. the error of a status change. */
    footer?: ReactNode;
};

/**
 * The card of a detail page with a picture (a video, a channel): the title and facts sit
 * beside the picture, like an album's header, and move below it only when they would
 * get less than 176px. The small card padding (12px) matches the cards of a
 * `StatusBoard` column, so the picture starts level with theirs.
 */
export function DetailMediaCard({ title, titleHidden = false, media, actions, children, flowRows = false, footer }: DetailMediaCardProps) {
    return (
        <Card size="sm">
            <CardContent className="space-y-3">
                {/* The actions belong to the card, so they sit in its corner. On a phone they get a row of
                    their own: beside the facts they would take the room the title needs next to the picture. */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="flex min-w-0 flex-1 flex-wrap items-start gap-4">
                        {media}
                        <div className="min-w-44 flex-1 space-y-3">
                            {titleHidden
                                ? <h1 className="sr-only">{title}</h1>
                                : <h1 className="text-2xl font-bold tracking-tight break-words sm:text-3xl">{title}</h1>}
                            {flowRows
                                ? <FlowingDetailList>{children}</FlowingDetailList>
                                : <DetailList>{children}</DetailList>}
                        </div>
                    </div>
                    {/* -mr-1 puts the last icon at the corner, like in CardActions. */}
                    {actions && <div className="-mr-1 flex shrink-0 items-center self-end">{actions}</div>}
                </div>
                {footer}
            </CardContent>
        </Card>
    );
}

type FactsCardProps = {
    /** The rows, as DetailRow elements. */
    children: ReactNode;
    /** Edit icon at the bottom right, right of the last row. */
    actions?: ReactNode;
};

/** Only the facts, without a title or picture: for a page whose name the breadcrumb already shows, e.g. the artist's details. */
export function FactsCard({ children, actions }: FactsCardProps) {
    return (
        <Card>
            <CardContent>
                <div className="flex items-end gap-2">
                    <DetailList className="min-w-0 flex-1">{children}</DetailList>
                    {/* Beside the last row, because a row of its own would only hold the icon.
                        -mr-1 puts it at the corner, like in CardActions. */}
                    {actions && <div className="-mr-1 flex shrink-0 items-center">{actions}</div>}
                </div>
            </CardContent>
        </Card>
    );
}

/**
 * The list that holds DetailRows: labels in one column, values in the other. Each label sits on
 * the first line of its value, so a value that wraps (a long title, path or sentence) hangs below.
 * Text and badges are both 20px high and start at the top: aligned by baseline, the smaller text
 * of a badge would push its row 1-2px apart, and the rows would be spaced unevenly.
 */
export function DetailList({ children, className }: { children: ReactNode; className?: string }) {
    return <dl className={cn("grid grid-cols-[auto_1fr] items-start gap-x-4 gap-y-2", className)}>{children}</dl>;
}

/** 6 rows are 160px high, so they end above the bottom of the 180px thumbnail; a seventh would not. */
const ROWS_BESIDE_THUMBNAIL = 6;

/**
 * A DetailList whose first column is as high as the thumbnail; the rest goes into a second one on a
 * wide screen, where one column would leave half the card empty. Each child counts as one row. The
 * subgrid shares the label column, so all labels line up while the rows are stacked.
 */
function FlowingDetailList({ children }: { children: ReactNode }) {
    // Leaves out the rows that are not shown (false, null).
    const rows = Children.toArray(children);
    const columnClassName = "col-span-2 grid grid-cols-subgrid content-start items-start gap-y-2";
    if (rows.length <= ROWS_BESIDE_THUMBNAIL) {
        return <DetailList>{rows}</DetailList>;
    }
    return (
        <DetailList className="2xl:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]">
            <div className={columnClassName}>{rows.slice(0, ROWS_BESIDE_THUMBNAIL)}</div>
            <div className={cn(columnClassName, "2xl:pl-4")}>{rows.slice(ROWS_BESIDE_THUMBNAIL)}</div>
        </DetailList>
    );
}

type DetailRowProps = {
    label: string;
    children: ReactNode;
};

/** One row of a DetailList: muted label left, value right. */
export function DetailRow({ label, children }: DetailRowProps) {
    return (
        <>
            <dt className="text-muted-foreground">{label}</dt>
            {/* min-w-0 lets long values and many badges wrap instead of widening the card on a phone.
                *:align-top keeps a row with a badge as high as a row of text. */}
            <dd className="min-w-0 break-words *:align-top">{children}</dd>
        </>
    );
}
