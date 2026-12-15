import { useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { cn } from "cn";
import { destructiveGhostClassName } from "@/components/common/destructive-ghost";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";

type DeleteSectionProps = {
    /** What is deleted, e.g. "album": the buttons say "Delete album" and "Keep album". */
    thing: string;
    /** What will be removed, shown once the user asked to delete. */
    description: ReactNode;
    isPending: boolean;
    error?: string;
    onConfirm: () => void;
};

/**
 * "Delete …" at the end of an edit dialog (album, video, channel). The first click only asks,
 * in place, so the edit dialog stays open and no second dialog is needed.
 */
export function DeleteSection({ thing, description, isPending, error, onConfirm }: DeleteSectionProps) {
    const [confirming, setConfirming] = useState(false);

    if (!confirming) {
        return (
            <Button
                type="button"
                variant="ghost"
                size="sm"
                className={cn("justify-start", destructiveGhostClassName)}
                onClick={() => setConfirming(true)}
            >
                <Trash2 aria-hidden="true" />
                Delete {thing}
            </Button>
        );
    }

    return (
        <div className="space-y-2 rounded-lg border border-destructive/40 p-3">
            <p className="text-sm break-words">{description}</p>
            <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setConfirming(false)}>
                    Keep {thing}
                </Button>
                <Button type="button" variant="destructive" size="sm" disabled={isPending} onClick={onConfirm}>
                    {isPending ? "Deleting…" : `Delete ${thing}`}
                </Button>
            </div>
            <FieldError>{error}</FieldError>
        </div>
    );
}
