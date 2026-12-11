import { Check, CircleX, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { useCopyToClipboard, type CopyState } from "@/hooks/useCopyToClipboard";

type CopyLinkButtonProps = {
    url: string;
    /** Used in the accessible name, e.g. "Copy link to My Video". */
    title?: string | null;
    /** `outline` matches the pills on video cards, `ghost` the icon buttons in tables. */
    variant?: "outline" | "ghost";
    className?: string;
};

function getLabels(state: CopyState, title: string | null | undefined) {
    if (state === "copied") {
        return { label: "Link copied", title: "Link copied" };
    }
    if (state === "failed") {
        return { label: "Could not copy link", title: "Could not copy link" };
    }
    return { label: `Copy link to ${title || "video"}`, title: "Copy link" };
}

export function CopyStateIcon({ state }: { state: CopyState }) {
    if (state === "copied") {
        return <Check aria-hidden="true" className="text-success" />;
    }
    if (state === "failed") {
        return <CircleX aria-hidden="true" className="text-destructive" />;
    }
    return <Copy aria-hidden="true" />;
}

/** Copies a video URL to the clipboard and briefly shows whether it worked. */
export function CopyLinkButton({ url, title, variant = "outline", className }: CopyLinkButtonProps) {
    const { state, copy } = useCopyToClipboard();
    const labels = getLabels(state, title);

    return (
        <Button
            type="button"
            variant={variant}
            size="icon-sm"
            // Muted like the subtitle pill next to it; in tables it matches the other icons.
            className={cn(variant === "outline" && "text-muted-foreground", className)}
            aria-label={labels.label}
            title={labels.title}
            onClick={() => copy(url)}
        >
            <CopyStateIcon state={state} />
        </Button>
    );
}
