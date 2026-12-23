import type { ReactNode } from "react";
import { cn } from "cn";
import { roundedRowClassName } from "@/components/common/rounded-rows";
import { Card } from "@/components/ui/card";

type SystemCardProps = {
    /** Left out when the page has only one card, because the breadcrumb already names it. */
    title?: string;
    children: ReactNode;
};

/**
 * One card of facts on a System page, e.g. "Disk". As wide as the page and with the same padding
 * as the cards around a table (keywords, tests), so the lines between the rows end at the same place.
 */
export function SystemCard({ title, children }: SystemCardProps) {
    return (
        <Card className="gap-2 p-2">
            {title && <h2 className="px-2 pt-2 text-xl font-semibold">{title}</h2>}
            {children}
        </Card>
    );
}

/** The rows of a `SystemCard`, built from `SystemFact`s. */
export function SystemFacts({ children }: { children: ReactNode }) {
    return <dl className="divide-y">{children}</dl>;
}

type SystemFactProps = {
    label: string;
    children: ReactNode;
};

/**
 * Label at the left edge, value at the right edge, however wide the card is. The line below and
 * the hover background (both like a table row) lead the eye from one to the other on a wide screen.
 */
export function SystemFact({ label, children }: SystemFactProps) {
    return (
        <div className={cn("flex items-start justify-between gap-4 p-2 transition-colors hover:bg-muted/50", roundedRowClassName)}>
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            {/* min-w-0 lets a long value (a path) wrap instead of widening the card on a phone.
                *:align-top keeps a row with a badge as high as a row of text (like DetailRow). */}
            <dd className="min-w-0 text-right break-words tabular-nums *:align-top">{children}</dd>
        </div>
    );
}

/** Holds an `InfoAlert` or `WarningAlert` below the rows, level with their text. */
export function SystemNote({ children }: { children: ReactNode }) {
    return <div className="px-2 pb-2">{children}</div>;
}
