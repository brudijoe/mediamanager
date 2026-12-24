import type { ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

type CollapsibleBoxProps = {
    title: string;
    /** Short info next to the title, e.g. "3 videos", or a `MetaLine` with a rating. */
    meta: ReactNode;
    /** Accessible name of the toggle button, e.g. "2026 videos (3)". */
    label: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    children: ReactNode;
};

/**
 * A card that expands to show its content, e.g. the videos of one year.
 * Looks like the artist and video cards, so lists look the same on every page.
 */
export function CollapsibleBox({ title, meta, label, open, onOpenChange, children }: CollapsibleBoxProps) {
    let chevron = <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />;
    if (open) {
        chevron = <ChevronUp aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />;
    }

    return (
        <Card className="gap-0 py-0">
            <Collapsible open={open} onOpenChange={onOpenChange}>
                <CollapsibleTrigger
                    aria-label={label}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl p-4 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                    {/* Same title + meta layout as the artist cards. */}
                    <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                        <span className="font-semibold break-words">{title}</span>
                        <span className="text-sm text-muted-foreground">{meta}</span>
                    </span>
                    {chevron}
                </CollapsibleTrigger>

                {/* 8px like a card around a list or table: their rows have 8px of their own, so the text lines up with the title. */}
                <CollapsibleContent className="px-2 pb-2">{children}</CollapsibleContent>
            </Collapsible>
        </Card>
    );
}
