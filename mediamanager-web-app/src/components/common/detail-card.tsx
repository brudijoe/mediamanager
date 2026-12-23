import type { ReactNode } from "react";
import { CardActions } from "@/components/common/card-actions";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "cn";

type DetailFactsProps = {
    /** The rows, as DetailRow elements. */
    children: ReactNode;
    /** Optional picture on the left, e.g. the album cover. It sits left of the rows when both fit, otherwise above them. */
    media?: ReactNode;
    /** Edit and trash icon right of the last row. */
    actions?: ReactNode;
};

/**
 * A picture with its label/value rows. Detail pages show it in a `DetailCard`; other
 * cards (e.g. the album being listened to) use it directly, so facts look the same everywhere.
 */
export function DetailFacts({ children, media, actions }: DetailFactsProps) {
    if (actions) {
        // The icons belong to the rows, not to the picture: a picture taller than the rows would
        // otherwise pull them below the last row. min-w-60 is min-w-44 plus the room for two icons.
        return (
            <div className="flex flex-wrap items-start gap-4">
                {media}
                <div className="min-w-60 flex-1">
                    <DetailCardBody actions={actions}>
                        <DetailList>{children}</DetailList>
                    </DetailCardBody>
                </div>
            </div>
        );
    }

    // Wraps by the room in the card, not by a breakpoint: the rows move below the picture
    // only when they would get less than 176px (min-w-44). So a small cover stays beside
    // them on a phone, and a large one moves up only where it really does not fit.
    // min-w-44 instead of basis-44: the browser counts a min-width when it measures how wide
    // the facts need to be (e.g. for the album's facts column), but not a flex-basis.
    return (
        <div className="flex flex-wrap items-start gap-4">
            {media}
            <DetailList className="min-w-44 flex-1">{children}</DetailList>
        </div>
    );
}

type DetailCardProps = DetailFactsProps & {
    /** The page title. It sits inside the card, so the name and its facts stay together. */
    title: string;
    /** Status select at the bottom left, like on the cards in a list. */
    status?: ReactNode;
};

/** The title and facts of a detail page (member, video, …) in one card. */
export function DetailCard({ title, actions, status, children, media }: DetailCardProps) {
    if (!status) {
        return (
            <DetailTitleCard title={title}>
                <DetailFacts media={media} actions={actions}>{children}</DetailFacts>
            </DetailTitleCard>
        );
    }
    return (
        <DetailTitleCard title={title} actions={actions} status={status}>
            <DetailFacts media={media}>{children}</DetailFacts>
        </DetailTitleCard>
    );
}

type DetailMediaCardProps = {
    /** The page title, beside the picture. */
    title: string;
    /** The picture, which also carries the actions (e.g. the video's thumbnail with its bar). */
    media: ReactNode;
    /** The rows, as DetailRow elements. */
    children: ReactNode;
    /** Below picture and facts, e.g. the error of a status change. */
    footer?: ReactNode;
};

/**
 * A detail page whose picture carries its actions (a video): the title and facts sit
 * beside the picture, like an album's header, and move below it only when they would
 * get less than 176px. The small card padding (12px) matches the cards of a
 * `StatusBoard` column, so the picture starts level with theirs.
 */
export function DetailMediaCard({ title, media, children, footer }: DetailMediaCardProps) {
    return (
        <Card size="sm">
            <CardContent className="space-y-3">
                <div className="flex flex-wrap items-start gap-4">
                    {media}
                    <div className="min-w-44 flex-1 space-y-3">
                        <h1 className="text-2xl font-bold tracking-tight break-words sm:text-3xl">{title}</h1>
                        <DetailList>{children}</DetailList>
                    </div>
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
                <DetailCardBody actions={actions}>
                    <DetailList>{children}</DetailList>
                </DetailCardBody>
            </CardContent>
        </Card>
    );
}

type DetailTitleCardProps = {
    /** The page title. */
    title: string;
    /** Edit and trash icon at the bottom right, like on the cards in a list. */
    actions?: ReactNode;
    /** Status select at the bottom left, like on the cards in a list. */
    status?: ReactNode;
    /** Everything below the title, e.g. the facts and songs of an album. */
    children: ReactNode;
};

/**
 * The card of a `DetailCard` with any content below the title. Use it when a page shows
 * more than facts in that card, e.g. the album page with its songs.
 */
export function DetailTitleCard({ title, actions, status, children }: DetailTitleCardProps) {
    return (
        <Card>
            <CardContent className="space-y-4">
                {/* break-words lets long titles wrap on a phone. */}
                <h1 className="text-2xl font-bold tracking-tight break-words sm:text-3xl">{title}</h1>
                <DetailCardBody status={status} actions={actions}>{children}</DetailCardBody>
            </CardContent>
        </Card>
    );
}

/**
 * Content and action row of a detail card. With a status, the row sits below the content: the
 * status on the left, the actions on the right. Without one, a row of its own would only hold
 * the icons, so they sit right of the content, at its bottom, instead: still at the bottom right.
 */
function DetailCardBody({ status, actions, children }: Pick<DetailTitleCardProps, "status" | "actions" | "children">) {
    if (status) {
        return (
            <>
                {children}
                <CardActions actions={actions}>{status}</CardActions>
            </>
        );
    }
    if (!actions) {
        return children;
    }
    return (
        <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">{children}</div>
            {/* -mr-1 puts the last icon at the corner, like in CardActions. */}
            <div className="-mr-1 flex shrink-0 items-center">{actions}</div>
        </div>
    );
}

/**
 * The list that holds DetailRows: labels in one column, values in the other. Each label sits on
 * the first line of its value (baseline), so a value that wraps (a long title, path or sentence)
 * hangs below and the labels keep the same distance as in rows of one line.
 */
export function DetailList({ children, className }: { children: ReactNode; className?: string }) {
    return <dl className={cn("grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-2", className)}>{children}</dl>;
}

type DetailRowProps = {
    label: string;
    children: ReactNode;
};

/** One row of a DetailCard: muted label left, value right. */
export function DetailRow({ label, children }: DetailRowProps) {
    return (
        <>
            <dt className="text-muted-foreground">{label}</dt>
            {/* min-w-0 lets long values and many badges wrap instead of widening the card on a phone. */}
            <dd className="min-w-0 break-words">{children}</dd>
        </>
    );
}
