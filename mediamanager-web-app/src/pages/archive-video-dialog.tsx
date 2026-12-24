import { useState } from "react";
import { RatingChoice, type RatingChoiceValue } from "@/components/common/rating-choice";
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
import { FieldLegend, FieldSet } from "@/components/ui/field";
import type { VideoDto } from "@/types/types";

type ArchiveVideoDialogProps = {
    video: Pick<VideoDto, "id" | "rating" | "skipped">;
    onClose: () => void;
    onConfirm: (rating: RatingChoiceValue) => void;
};

/**
 * Asks before archiving, because the video then disappears from the lists (ADR 0034). The rating
 * is offered here, so a mediocre video counts in its channel's average, too (ADR 0035).
 */
export function ArchiveVideoDialog({ video, onClose, onConfirm }: ArchiveVideoDialogProps) {
    const [rating, setRating] = useState<RatingChoiceValue>({ rating: video.rating, skipped: video.skipped });

    function confirm() {
        onClose();
        onConfirm(rating);
    }

    return (
        <Dialog open onOpenChange={onClose}>
            {/* As wide as a form: in the narrower confirmation the "10" wrapped into a second row. */}
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Archive this video?</DialogTitle>
                    <DialogDescription>
                        It counts as seen and disappears from your lists. To get it back, add its link again.
                    </DialogDescription>
                </DialogHeader>
                <FieldSet className="gap-2">
                    <FieldLegend variant="label">Rating (optional)</FieldLegend>
                    {/* No "Skip": leaving the rating out says the same here. */}
                    <RatingChoice idPrefix={`archive-rating-${video.id}`} value={rating} onValueChange={setRating} withSkip={false} />
                </FieldSet>
                <DialogFooter>
                    <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                    <Button type="button" onClick={confirm}>Archive video</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
