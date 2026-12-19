import type { ReactNode, Ref } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

type DetailSectionProps = {
    title: string;
    /** What is set, shown next to the title while the section is closed, e.g. the rating's badge. */
    summary: ReactNode;
    /** Shows "(required)" next to the title. */
    required?: boolean;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** The section's content, used to move the focus to a missing field. */
    contentRef?: Ref<HTMLDivElement>;
    children: ReactNode;
};

/**
 * One video detail that folds into a single row, so the overlay stays low
 * while the user watches; the row still shows what is set.
 */
export function DetailSection({ title, summary, required = false, open, onOpenChange, contentRef, children }: DetailSectionProps) {
    let chevron = <ChevronRight data-icon="inline-start" />;
    if (open) {
        chevron = <ChevronDown data-icon="inline-start" />;
    }
    return (
        <Collapsible open={open} onOpenChange={onOpenChange}>
            <CollapsibleTrigger render={<Button type="button" variant="ghost" size="sm" className="w-full justify-start" />}>
                {chevron}
                <span className="font-medium">{title}</span>
                {required && <span aria-hidden="true" className="font-normal text-muted-foreground">(required)</span>}
                {!open && <span className="flex min-w-0 items-center gap-1 truncate font-normal text-muted-foreground">{summary}</span>}
            </CollapsibleTrigger>
            <CollapsibleContent ref={contentRef} className="px-2 pt-2 pb-1">
                {children}
            </CollapsibleContent>
        </Collapsible>
    );
}
