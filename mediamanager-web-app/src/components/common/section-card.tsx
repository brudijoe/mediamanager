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
    /** Counts below the name, e.g. "43 videos · 12 highlights". Empty while they load, so no wrong 0 flashes. */
    meta: ReactNode;
    to: string;
    /** Accessible name of the link when label and info line together are too long, e.g. "Open ChaeWon". */
    linkLabel?: string;
    /** Below the info line, e.g. the badges of a member's other groups. */
    children?: ReactNode;
};

/**
 * A card that opens a page: an artist, a member, a channel, or one section such as an artist's
 * videos or the System page's storage. Always the same: a round picture or icon on the left, the name and
 * a short info line beside it.
 */
export function SectionCard({ icon: Icon, color, picture, label, meta, to, linkLabel, children }: SectionCardProps) {
    let iconClassName = "bg-muted text-muted-foreground";
    if (color) {
        iconClassName = sectionIconClassNames[color];
    }

    return (
        <li>
            <Card className="h-full p-0">
                <Link
                    to={to}
                    aria-label={linkLabel}
                    className="flex h-full w-full items-center gap-3 rounded-xl p-4 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                    {picture}
                    {/* As large and round as the artist's picture, so the names line up. */}
                    {Icon && (
                        <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-full", iconClassName)}>
                            <Icon aria-hidden="true" className="size-6" />
                        </span>
                    )}
                    {/* div, not span: the children may be a list. */}
                    <div className="min-w-0 flex-1">
                        <span className="block font-semibold leading-snug break-words">{label}</span>
                        {/* min-h keeps the card at the same height while the counts load. */}
                        <span className="block min-h-5 text-sm break-words text-muted-foreground">{meta}</span>
                        {children}
                    </div>
                </Link>
            </Card>
        </li>
    );
}

/** The grid of `SectionCard`s: one column on a phone, three on a wide screen. */
export function SectionCardGrid({ label, children }: { label: string; children: ReactNode }) {
    return <ul aria-label={label} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</ul>;
}

/** The grid while its cards load. The label names what loads, e.g. "Loading artists". */
export function SectionCardGridSkeleton({ label }: { label: string }) {
    return (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label={label}>
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
        </div>
    );
}
