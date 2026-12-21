import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { sectionIconClassNames, type SectionColor } from "@/components/common/section-color";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "@/components/ui/empty";

type EmptyStateProps = {
    title: string;
    description?: ReactNode;
    icon?: LucideIcon;
    /** The color of the content that is missing, e.g. "videos"; gray without one ("not found", "no results"). */
    color?: SectionColor;
    /** Optional actions, e.g. a button to add the first item. */
    children?: ReactNode;
};

/**
 * The one way to show "nothing here" in the app.
 * Wraps shadcn's Empty so every page uses the same layout and spacing.
 */
export function EmptyState({ title, description, icon: Icon, color, children }: EmptyStateProps) {
    return (
        // shadcn's Empty only sets the border style, so the width is added here.
        <Empty className="border">
            <EmptyHeader>
                {Icon && (
                    <EmptyMedia variant="icon" className={color && sectionIconClassNames[color]}>
                        <Icon aria-hidden="true" />
                    </EmptyMedia>
                )}
                <EmptyTitle>{title}</EmptyTitle>
                {description && <EmptyDescription>{description}</EmptyDescription>}
            </EmptyHeader>
            {children && <EmptyContent>{children}</EmptyContent>}
        </Empty>
    );
}
