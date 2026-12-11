import { useEffect, useState } from "react";
import { Check, CircleX, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "cn";

type CopyState = "idle" | "copied" | "failed";

type CopyLinkButtonProps = {
    url: string;
    /** Used in the accessible name, e.g. "Copy link to My Video". */
    title?: string | null;
    /** `outline` matches the pills on video cards, `ghost` the icon buttons in tables. */
    variant?: "outline" | "ghost";
    className?: string;
};

// How long the check mark stays visible after copying.
const FEEDBACK_DURATION_MS = 2000;

async function copyText(text: string) {
    // `navigator.clipboard` only exists in secure contexts (https or localhost). The app is also
    // opened over plain http in the home network, so fall back to the old textarea trick there.
    if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        return;
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();

    if (!copied) {
        throw new Error("Copy command failed");
    }
}

function getLabels(state: CopyState, title: string | null | undefined) {
    if (state === "copied") {
        return { label: "Link copied", title: "Link copied" };
    }
    if (state === "failed") {
        return { label: "Could not copy link", title: "Could not copy link" };
    }
    return { label: `Copy link to ${title || "video"}`, title: "Copy link" };
}

function CopyStateIcon({ state }: { state: CopyState }) {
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
    const [state, setState] = useState<CopyState>("idle");

    // Go back to the copy icon after a moment, so the button can be used again.
    useEffect(() => {
        if (state === "idle") return;

        const timeoutId = window.setTimeout(() => setState("idle"), FEEDBACK_DURATION_MS);
        return () => window.clearTimeout(timeoutId);
    }, [state]);

    async function handleClick() {
        try {
            await copyText(url);
            setState("copied");
        } catch {
            setState("failed");
        }
    }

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
            onClick={handleClick}
        >
            <CopyStateIcon state={state} />
        </Button>
    );
}
