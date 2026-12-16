import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";

type DetailCardProps = {
    /** The rows, as DetailRow elements. */
    children: ReactNode;
    /** Optional picture on the left, e.g. the album cover. On phones it sits above the rows; from sm the picture and the rows are centered on each other. */
    media?: ReactNode;
};

/** The facts of a detail page (member, album, keyword) in one card, as label/value rows. */
export function DetailCard({ children, media }: DetailCardProps) {
    return (
        <Card>
            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
                {media}
                <dl className="grid min-w-0 grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2">{children}</dl>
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
