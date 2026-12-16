import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";

type DetailFactsProps = {
    /** The rows, as DetailRow elements. */
    children: ReactNode;
    /** Optional picture on the left, e.g. the album cover. On phones it sits above the rows; from sm it sits left of them, both flush with the top below the title. */
    media?: ReactNode;
};

/**
 * A picture with its label/value rows. Detail pages show it in a `DetailCard`; other
 * cards (e.g. the album being listened to) use it directly, so facts look the same everywhere.
 */
export function DetailFacts({ children, media }: DetailFactsProps) {
    return (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            {media}
            <dl className="grid min-w-0 grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2">{children}</dl>
        </div>
    );
}

type DetailCardProps = DetailFactsProps & {
    /** The page title. It sits inside the card, so the name and its facts stay together. */
    title: string;
};

/** The title and facts of a detail page (member, video, …) in one card. */
export function DetailCard({ title, children, media }: DetailCardProps) {
    return (
        <DetailTitleCard title={title}>
            <DetailFacts media={media}>{children}</DetailFacts>
        </DetailTitleCard>
    );
}

type DetailTitleCardProps = {
    /** The page title. */
    title: string;
    /** Everything below the title, e.g. the facts and songs of an album. */
    children: ReactNode;
};

/**
 * The card of a `DetailCard` with any content below the title. Use it when a page shows
 * more than facts in that card, e.g. the album page with its songs.
 */
export function DetailTitleCard({ title, children }: DetailTitleCardProps) {
    return (
        <Card>
            <CardContent className="space-y-4">
                {/* min-w-0 and break-words let long titles wrap on a phone. */}
                <h1 className="min-w-0 text-2xl font-bold tracking-tight break-words sm:text-3xl">{title}</h1>
                {children}
            </CardContent>
        </Card>
    );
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
