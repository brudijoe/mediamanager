import { Link } from "react-router";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "cn";
import { sectionIconClassNames, type SectionColor } from "@/components/common/section-color";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type SectionCardProps = {
    /** Icon of the section, e.g. Video. */
    icon?: LucideIcon;
    /** Color of the icon and its circle; gray without one. */
    color?: SectionColor;
    /** Shown instead of an icon, e.g. the artist's picture on the card that opens the details. */
    picture?: ReactNode;
    label: string;
    /** A small icon right of the name that marks a special kind, e.g. the note of an artist saved only for its music. */
    labelIcon?: ReactNode;
    /** Counts below the name, only text, e.g. "43 videos · 12 highlights". Empty ("") while they load, so no wrong 0 flashes. */
    meta?: ReactNode;
    to: string;
    /** Accessible name of the link when label and info line together are too long, e.g. "Open ChaeWon". */
    linkLabel?: string;
    /** An icon button at the right edge, e.g. the bell of a channel; the rest of the card stays the link. */
    action?: ReactNode;
    /** Badges in a row of their own below the info line, e.g. ratings: beside text they sit too close to the name. */
    children?: ReactNode;
};

/**
 * A card that opens a page: an artist, a member, a channel, or one section such as an artist's
 * videos or the System page's storage. Always the same: a round picture or icon on the left, the name and
 * a short info line beside it, then the badges. The picture is as high as these three lines, so cards with
 * and without badges have the same height.
 */
export function SectionCard({ icon: Icon, color, picture, label, labelIcon, meta, to, linkLabel, action, children }: SectionCardProps) {
    let iconClassName = "bg-muted text-muted-foreground";
    if (color) {
        iconClassName = sectionIconClassNames[color];
    }

    return (
        <li>
            <Card className="relative h-full p-0">
                <Link
                    to={to}
                    aria-label={linkLabel}
                    className={cn(
                        "flex h-full w-full items-center gap-3 rounded-xl p-4 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50",
                        action && "pr-14",
                    )}
                >
                    {picture}
                    {/* As large and round as the artist's picture, so the names line up. */}
                    {Icon && (
                        <span className={cn("flex size-16 shrink-0 items-center justify-center rounded-full", iconClassName)}>
                            <Icon aria-hidden="true" className="size-6" />
                        </span>
                    )}
                    {/* div, not span: the children may be a list. */}
                    <div className="min-w-0 flex-1">
                        <span className="block font-semibold leading-snug break-words">
                            {label}
                            {labelIcon && <span className="ml-1.5 inline-block align-[-0.125em]">{labelIcon}</span>}
                        </span>
                        {/* min-h keeps the card at the same height while the counts load. */}
                        {meta !== undefined && <span className="block min-h-5 text-sm break-words text-muted-foreground">{meta}</span>}
                        <div className="mt-1 flex flex-wrap gap-1 empty:hidden">{children}</div>
                    </div>
                </Link>
                {/* Above the link, not inside it: a button in a link would be two controls in one. */}
                {action && <div className="absolute top-1/2 right-4 -translate-y-1/2">{action}</div>}
            </Card>
        </li>
    );
}

/** The grid of `SectionCard`s: one column on a phone, three on a wide screen. */
export function SectionCardGrid({ label, children }: { label: string; children: ReactNode }) {
    // grid-cols-1 lets a long name without spaces break instead of widening the page.
    return <ul aria-label={label} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</ul>;
}

/** The grid while its cards load. The label names what loads, e.g. "Loading artists". */
export function SectionCardGridSkeleton({ label }: { label: string }) {
    return (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label={label}>
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
        </div>
    );
}
