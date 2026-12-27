import { LoaderCircle } from "lucide-react";
import { cn } from "cn";

type PendingLabelProps = {
    pending: boolean;
    /** The action, e.g. "Save album". */
    label: string;
    /** Shown while it runs, e.g. "Saving…". */
    pendingLabel: string;
};

/**
 * What a button shows while its action runs, the same everywhere: a spinner and a text.
 * The text names what happens, the spinner shows that it is still going on.
 *
 * The button keeps its width while it runs: both texts share
 * one grid cell, so the button is as wide as the longer one and does not
 * shrink or grow when "Save album" turns into "Saving…". The hidden text
 * (`invisible`) only holds the space; `aria-hidden` keeps it out of the
 * button's name, also in tests that load no CSS.
 */
export function PendingLabel({ pending, label, pendingLabel }: PendingLabelProps) {
    return (
        <span className="inline-grid justify-items-center">
            <span aria-hidden={pending} className={cn("col-start-1 row-start-1", pending && "invisible")}>{label}</span>
            <span aria-hidden={!pending} className={cn("col-start-1 row-start-1 inline-flex items-center gap-1.5", !pending && "invisible")}>
                {/* Also there while hidden, so its width is already part of the button. */}
                <LoaderCircle aria-hidden="true" className={cn(pending && "animate-spin")} />
                {pendingLabel}
            </span>
        </span>
    );
}
