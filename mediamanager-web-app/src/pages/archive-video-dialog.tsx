import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

type ArchiveVideoDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: () => void;
};

/** Asks before archiving, because the video then disappears from the lists (ADR 0034). */
export function ArchiveVideoDialog({ open, onOpenChange, onConfirm }: ArchiveVideoDialogProps) {
    function confirm() {
        onOpenChange(false);
        onConfirm();
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Archive this video?</DialogTitle>
                    <DialogDescription>
                        It counts as seen and disappears from your lists. To get it back, add its link again.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                    <Button type="button" onClick={confirm}>Archive video</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
