import { useState } from "react";
import type { MemberDto } from "@/api/artists";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

interface DeleteMemberDialogProps {
    member: MemberDto;
    isPending: boolean;
    error?: string;
    onDelete: (id: number, onSuccess: () => void) => void;
}

/**
 * Confirmation dialog for deleting a band member.
 */
export function DeleteMemberDialog({ member, isPending, error, onDelete }: DeleteMemberDialogProps) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
                Delete
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <div className="grid gap-4">
                        <DialogHeader>
                            <DialogTitle>Delete {member.name}?</DialogTitle>
                            <DialogDescription>
                                Members assigned to saved videos cannot be deleted.
                            </DialogDescription>
                        </DialogHeader>
                        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                variant="destructive"
                                disabled={isPending}
                                onClick={() => onDelete(member.id, () => setOpen(false))}
                            >
                                {isPending ? "Deleting…" : "Delete"}
                            </Button>
                        </DialogFooter>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
