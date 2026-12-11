import { useEffect, useState } from "react";

export type CopyState = "idle" | "copied" | "failed";

// How long the "copied" / "failed" feedback stays visible.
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

/** Copies text and briefly reports whether it worked, then goes back to "idle". */
export function useCopyToClipboard() {
    const [state, setState] = useState<CopyState>("idle");

    useEffect(() => {
        if (state === "idle") return;

        const timeoutId = window.setTimeout(() => setState("idle"), FEEDBACK_DURATION_MS);
        return () => window.clearTimeout(timeoutId);
    }, [state]);

    async function copy(text: string) {
        try {
            await copyText(text);
            setState("copied");
        } catch {
            setState("failed");
        }
    }

    return { state, copy };
}
