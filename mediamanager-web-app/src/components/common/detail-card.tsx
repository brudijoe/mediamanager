import { Children, type ReactNode, type Ref } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { useRowsPerColumn } from "@/hooks/useRowsPerColumn";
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
    /** On a wide screen the rows go down beside the thumbnail, and the rest continues in the next column. */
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
                                ? <FlowingDetailList pictureHeight={THUMBNAIL_HEIGHT} columnsFrom="2xl">{children}</FlowingDetailList>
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
    /** The round picture (80px) left of the facts. On a wide screen the facts that do not fit beside it go into the next column. */
    picture?: ReactNode;
};

/** The facts without a title: for a page whose name the breadcrumb already shows, e.g. the artist's details. */
export function FactsCard({ children, actions, picture }: FactsCardProps) {
    return (
        <Card>
            <CardContent className="flex flex-wrap items-center gap-4">
                {picture}
                {/* The facts move below the picture when they would get less than 176px (a 320px phone). */}
                <div className="flex min-w-44 flex-1 items-end gap-2 self-stretch">
                    {picture
                        ? <FlowingDetailList pictureHeight={AVATAR_HEIGHT} className="min-w-0 flex-1">{children}</FlowingDetailList>
                        : <DetailList className="min-w-0 flex-1">{children}</DetailList>}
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
export function DetailList({ children, className, ref }: { children: ReactNode; className?: string; ref?: Ref<HTMLDListElement> }) {
    return <dl ref={ref} className={cn("grid grid-cols-[auto_1fr] items-start gap-x-4 gap-y-2", className)}>{children}</dl>;
}

/** A video's thumbnail (320px wide, 16:9): room for 6 rows of one line. */
const THUMBNAIL_HEIGHT = 180;

/** The round picture of an artist, member or channel: room for 3 rows of one line. */
const AVATAR_HEIGHT = 80;

/**
 * By the number of columns. A column is as wide as its longest value (up to a share of the card, then
 * it wraps), so the next one follows at the same distance on every card, however wide the card is.
 */
const flowingColumnsClassNames: Record<number, string> = {
    2: "lg:grid-cols-[auto_fit-content(33%)_auto_minmax(0,1fr)]",
    3: "lg:grid-cols-[auto_fit-content(20%)_auto_fit-content(20%)_auto_minmax(0,1fr)]",
    // Four need more room: first two and two below each other. The last value never wraps for longer ones before it.
    4: "lg:grid-cols-[auto_fit-content(33%)_auto_minmax(0,1fr)] 2xl:grid-cols-[auto_fit-content(20%)_auto_fit-content(20%)_auto_fit-content(20%)_auto_minmax(max-content,1fr)]",
};

/** A video's rows, at most 11, so two columns: beside its thumbnail and the "Highlights" column there is no room for them at `lg:`. */
const videoColumnsClassName = "2xl:grid-cols-[auto_fit-content(33%)_auto_minmax(0,1fr)]";

type FlowingDetailListProps = {
    children: ReactNode;
    /** In px, or how high the columns shall be without a picture. They end above the picture's bottom, except the last one when there is too much. */
    pictureHeight: number;
    /** The width with columns: `lg:`, or `2xl:` for a card that shares the page with another column. */
    columnsFrom?: "lg" | "2xl";
    className?: string;
};

/**
 * A DetailList whose columns are as high as the picture: on a wide screen the rows that do not fit
 * go into the next column, where one column would leave half the card empty. Each child counts as one
 * row. The subgrid shares the label column, so all labels line up while the rows are stacked.
 */
function FlowingDetailList({ children, pictureHeight, columnsFrom = "lg", className }: FlowingDetailListProps) {
    // Leaves out the rows that are not shown (false, null).
    const rows = Children.toArray(children);
    const { listRef, rowsPerColumn } = useRowsPerColumn(children, rows.length, pictureHeight);
    if (rowsPerColumn.length < 2) {
        return <DetailList className={className}>{rows}</DetailList>;
    }

    const columns: ReactNode[][] = [];
    let start = 0;
    for (const rowCount of rowsPerColumn) {
        columns.push(rows.slice(start, start + rowCount));
        start += rowCount;
    }

    const columnsClassName = columnsFrom === "2xl" ? videoColumnsClassName : flowingColumnsClassNames[columns.length];
    /** The room to the column on the left, only once there is one. */
    function gapClassName(index: number) {
        if (index === 0) {
            return undefined;
        }
        // The third of four starts the second line at `lg:`.
        const isBesideFrom2xl = columnsFrom === "2xl" || (columns.length === 4 && index === 2);
        return isBesideFrom2xl ? "2xl:pl-8" : "lg:pl-8";
    }

    return (
        <DetailList ref={listRef} className={cn(columnsClassName, className)}>
            {columns.map((columnRows, index) => (
                <div
                    key={index}
                    className={cn("col-span-2 grid grid-cols-subgrid content-start items-start gap-y-2", gapClassName(index))}
                >
                    {columnRows}
                </div>
            ))}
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
