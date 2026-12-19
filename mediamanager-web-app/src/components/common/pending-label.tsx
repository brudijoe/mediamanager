import { cn } from "cn";

type PendingLabelProps = {
    pending: boolean;
    /** The action, e.g. "Save album". */
    label: string;
    /** Shown while it runs, e.g. "Saving…". */
    pendingLabel: string;
};

/**
 * Button text that keeps the button's width while it runs: both texts share
 * one grid cell, so the button is as wide as the longer one and does not
 * shrink or grow when "Save album" turns into "Saving…". The hidden text
 * (`invisible`) only holds the space; `aria-hidden` keeps it out of the
 * button's name, also in tests that load no CSS.
 */
export function PendingLabel({ pending, label, pendingLabel }: PendingLabelProps) {
    return (
        <span className="inline-grid justify-items-center">
            <span aria-hidden={pending} className={cn("col-start-1 row-start-1", pending && "invisible")}>{label}</span>
            <span aria-hidden={!pending} className={cn("col-start-1 row-start-1", !pending && "invisible")}>{pendingLabel}</span>
        </span>
    );
}
