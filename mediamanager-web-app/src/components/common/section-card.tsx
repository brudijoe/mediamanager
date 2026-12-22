import { Link } from "react-router";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "cn";
import { sectionIconClassNames, type SectionColor } from "@/components/common/section-color";
import { Card } from "@/components/ui/card";

type SectionCardProps = {
    /** Icon of the section, e.g. Video. */
    icon?: LucideIcon;
    /** Color of the icon and its circle; gray without one. */
    color?: SectionColor;
    /** Shown instead of an icon, e.g. the artist's picture on the card that opens the details. */
    picture?: ReactNode;
    label: string;
    /** Counts below the name, e.g. "43 videos · 12 highlights". Empty while they load, so no wrong 0 flashes. */
    meta: string;
    to: string;
};

/**
 * A card that opens one section of a page, e.g. an artist's videos or the System page's storage.
 * Same layout as the cards on the artists page: a round picture or icon on the left, the name and
 * a short info line beside it.
 */
export function SectionCard({ icon: Icon, color, picture, label, meta, to }: SectionCardProps) {
    let iconClassName = "bg-muted text-muted-foreground";
    if (color) {
        iconClassName = sectionIconClassNames[color];
    }

    return (
        <li>
            <Card className="p-0">
                <Link
                    to={to}
                    className="flex w-full items-center gap-3 rounded-xl p-4 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                    {picture}
                    {/* As large and round as the artist's picture, so the names line up. */}
                    {Icon && (
                        <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-full", iconClassName)}>
                            <Icon aria-hidden="true" className="size-6" />
                        </span>
                    )}
                    <span className="min-w-0 flex-1">
                        <span className="block font-semibold leading-snug break-words">{label}</span>
                        {/* min-h keeps the card at the same height while the counts load. */}
                        <span className="block min-h-5 text-sm break-words text-muted-foreground">{meta}</span>
                    </span>
                </Link>
            </Card>
        </li>
    );
}
