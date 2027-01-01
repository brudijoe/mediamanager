import type { ReactNode } from "react";
import {
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "cn";

// Widths from the dialog size rule in .claude/rules/design.md: large forms use 2xl, tables/lists 4xl.
const sizeClassNames = {
    "2xl": "sm:max-w-2xl",
    "4xl": "sm:max-w-4xl",
};

type ScrollableDialogContentProps = {
    title: ReactNode;
    description: ReactNode;
    /** Buttons at the bottom, e.g. "Cancel" and the submit button. They stay visible while the body scrolls. */
    footer: ReactNode;
    /** When set, the dialog is a <form>, so Enter and the submit button work. */
    onSubmit?: React.ComponentProps<"form">["onSubmit"];
    /** Skips the browser's own check, for forms that show their errors next to each field. */
    noValidate?: boolean;
    size?: keyof typeof sizeClassNames;
    /** As high as its content, for forms: a short one would leave the fixed height half empty. */
    fitContent?: boolean;
    children: ReactNode;
};

/**
 * Dialog content for long forms and lists: header and footer stay in place, only the body scrolls.
 * Use it inside <Dialog> instead of <DialogContent>.
 */
export function ScrollableDialogContent({
    title,
    description,
    footer,
    onSubmit,
    noValidate,
    size = "2xl",
    fitContent = false,
    children,
}: ScrollableDialogContentProps) {
    // The fixed height keeps the dialog from jumping while content loads;
    // max-h keeps it on screen on short phones.
    const contentClassName = cn(
        !fitContent && "h-[min(90dvh,48rem)]",
        "max-h-[calc(100dvh-2rem)] grid-rows-[minmax(0,1fr)] overflow-hidden",
        sizeClassNames[size],
    );
    // Three rows: header, scrolling body (takes the rest), footer.
    const layoutClassName = "grid min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-0";

    const layout = (
        <>
            <DialogHeader className="pb-4">
                <DialogTitle>{title}</DialogTitle>
                <DialogDescription>{description}</DialogDescription>
            </DialogHeader>
            {/* The scroll area clips overflow, so the content gets room for the focus ring (pl-1, -ml-1).
                pr-3 keeps the content clear of the scrollbar, which lies on top of the content;
                -mr-3 moves that gap into the dialog's padding, so the fields end flush with the buttons. */}
            <ScrollArea className="-mr-3 -ml-1 min-h-0">
                <div className="grid gap-4 py-1 pr-3 pl-1">{children}</div>
            </ScrollArea>
            <DialogFooter className="mt-4 flex-row justify-end">{footer}</DialogFooter>
        </>
    );

    if (onSubmit) {
        return (
            <DialogContent className={contentClassName}>
                <form onSubmit={onSubmit} noValidate={noValidate} className={layoutClassName}>
                    {layout}
                </form>
            </DialogContent>
        );
    }

    return (
        <DialogContent className={contentClassName}>
            <div className={layoutClassName}>{layout}</div>
        </DialogContent>
    );
}
