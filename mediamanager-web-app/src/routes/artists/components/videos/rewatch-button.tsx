import { useRef, useState, type MouseEvent } from "react";
import { cn } from "cn";
import { CirclePlay, Repeat, Trash2 } from "lucide-react";
import { destructiveGhostClassName } from "@/components/common/destructive-ghost";
import { PendingLabel } from "@/components/common/pending-label";
import { playerControlClassName } from "@/components/common/player-control";
import { SystemFact, SystemFacts } from "@/components/common/system-card";
import { UndoIconButton } from "@/components/common/undo-icon-button";
import { Button, buttonVariants } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";
import { useAddRewatch, useDeleteRewatch } from "@/hooks/useVideos";
import { formatGermanDateTime } from "@/lib/format-date";
import { youtubeUrlAtTimestamp } from "@/lib/youtube-timestamp";
import type { VideoDto } from "@/types/types";

type Rewatch = VideoDto["rewatches"][number];

type RewatchRowProps = {
    videoId: number;
    rewatch: Rewatch;
    /** Which rewatch it is, e.g. 2 for "2x"; null once it is deleted. */
    count: number | null;
    onDeletedChange: (rewatch: Rewatch, deleted: boolean) => void;
};

/**
 * One rewatch. The trash icon deletes at once and the row stays with "Undo" (ADR 0039), so there is
 * no question, neither in a second dialog nor with a button a double click would hit.
 */
function RewatchRow({ videoId, rewatch, count, onDeletedChange }: RewatchRowProps) {
    const deleteMutation = useDeleteRewatch();
    const restoreMutation = useAddRewatch();
    const time = formatGermanDateTime(rewatch.watchedAt);
    const error = deleteMutation.error ?? restoreMutation.error;
    const isPending = deleteMutation.isPending || restoreMutation.isPending;

    function deleteRewatch() {
        restoreMutation.reset();
        onDeletedChange(rewatch, true);
        deleteMutation.mutate({ videoId, rewatchId: rewatch.id }, {
            onError: () => onDeletedChange(rewatch, false),
        });
    }

    function undo() {
        // Not `disabled`: the button has the focus, which would get lost while the rewatch is deleted.
        if (isPending) {
            return;
        }
        restoreMutation.mutate({ videoId, watchedAt: rewatch.watchedAt }, {
            onSuccess: () => onDeletedChange(rewatch, false),
        });
    }

    const isDeleted = count === null;
    return (
        <SystemFact label={isDeleted ? "Deleted" : `${count}x`}>
            <span className={cn("flex items-center justify-end gap-2", isDeleted && "text-muted-foreground")}>
                <span className={cn(isDeleted && "line-through")}>{time}</span>
                {/* -my-1 keeps the row as high as one without icons. */}
                <span className="-my-1 flex">
                    {isDeleted && (
                        <UndoIconButton label="Undo delete" title="Undo delete" autoFocus aria-disabled={isPending} onClick={undo} />
                    )}
                    {/* Stays in its place, disabled, so a double click does not hit "Undo". */}
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className={destructiveGhostClassName}
                        aria-label={`Delete rewatch ${time}`}
                        title="Delete rewatch"
                        disabled={isDeleted}
                        onClick={deleteRewatch}
                    >
                        <Trash2 aria-hidden="true" />
                    </Button>
                </span>
            </span>
            <FieldError className="mt-2">{error?.message}</FieldError>
        </SystemFact>
    );
}

/**
 * Every time as a row like on the System pages, the latest first: "2x", its date and the trash icon.
 * It is built anew with every opening of the dialog, so a deleted rewatch can be undone until then.
 */
function WatchedTimes({ video }: { video: Pick<VideoDto, "id" | "watchedAt" | "rewatches"> }) {
    const [deleted, setDeleted] = useState<Rewatch[]>([]);
    const list = useRef<HTMLDivElement>(null);
    const deletedIds = deleted.map((rewatch) => rewatch.id);
    const saved = video.rewatches.filter((rewatch) => !deletedIds.includes(rewatch.id));
    // A restored rewatch has a new id: until its deleted row is gone, only the restored one shows.
    const shownDeleted = deleted.filter((rewatch) => !saved.some((item) => item.watchedAt === rewatch.watchedAt));
    const rows = [
        ...saved.map((rewatch, index) => ({ rewatch, count: index + 1 })),
        ...shownDeleted.map((rewatch) => ({ rewatch, count: null })),
    ].sort((first, second) => second.rewatch.watchedAt.localeCompare(first.rewatch.watchedAt));
    let firstTime = "Unknown date";
    if (video.watchedAt) {
        firstTime = formatGermanDateTime(video.watchedAt);
    }

    function changeDeleted(rewatch: Rewatch, isDeleted: boolean) {
        if (isDeleted) {
            setDeleted((current) => [...current, rewatch]);
            return;
        }
        // "Undo" goes away with the focus. The list takes it, where Enter does nothing.
        list.current?.focus();
        setDeleted((current) => current.filter((item) => item.id !== rewatch.id));
    }

    // The list grows with every rewatch, so it scrolls instead of pushing the buttons away.
    // -mx-2 puts the text of the rows, which have 8px padding, level with the title.
    return (
        <div ref={list} tabIndex={-1} className="-mx-2 max-h-56 overflow-y-auto outline-none">
            <SystemFacts>
                {rows.map(({ rewatch, count }) => (
                    <RewatchRow
                        key={rewatch.id}
                        videoId={video.id}
                        rewatch={rewatch}
                        count={count}
                        onDeletedChange={changeDeleted}
                    />
                ))}
                {/* The first time belongs to the video's status, so it has no trash icon; pr-9 is its room. */}
                <SystemFact label="First time"><span className="pr-9">{firstTime}</span></SystemFact>
            </SystemFacts>
        </div>
    );
}

/**
 * On the thumbnail of the video page: opens the video on YouTube and counts it as watched again
 * (ADR 0039), or only counts it. It asks first, because a slip would falsify the count, and shows
 * the earlier times to correct one.
 */
export function RewatchButton({ video }: { video: Pick<VideoDto, "id" | "url" | "watchedAt" | "rewatches"> }) {
    const [open, setOpen] = useState(false);
    const addMutation = useAddRewatch();
    const watchLink = useRef<HTMLAnchorElement>(null);

    function changeOpen(nextOpen: boolean) {
        setOpen(nextOpen);
        if (nextOpen) {
            addMutation.reset();
        }
    }

    function addRewatch() {
        addMutation.mutate({ videoId: video.id, watchedAt: null }, { onSuccess: () => setOpen(false) });
    }

    function watchOnYouTube(event: MouseEvent) {
        // A second click while the first is saved would count twice.
        if (addMutation.isPending) {
            event.preventDefault();
            return;
        }
        addRewatch();
    }

    return (
        <Dialog open={open} onOpenChange={changeOpen}>
            <Button
                type="button"
                variant="outline"
                size="icon-sm"
                className={cn("text-muted-foreground", playerControlClassName)}
                aria-label="Rewatch video"
                title="Rewatch video"
                onClick={() => changeOpen(true)}
            >
                <Repeat aria-hidden="true" />
            </Button>
            {/* Otherwise the first trash icon gets the focus, and Enter would delete instead of rewatch. */}
            <DialogContent initialFocus={watchLink}>
                <DialogHeader>
                    <DialogTitle>Rewatch this video?</DialogTitle>
                </DialogHeader>
                <WatchedTimes video={video} />
                <FieldError>{addMutation.error?.message}</FieldError>
                <DialogFooter>
                    {/* For a video that was already watched again, e.g. on the TV. */}
                    <Button type="button" variant="outline" disabled={addMutation.isPending} onClick={addRewatch}>
                        <PendingLabel pending={addMutation.isPending} label="Add rewatch" pendingLabel="Adding…" />
                    </Button>
                    {/* A real link: the browser would block a tab opened after saving as a pop-up. The dialog
                        closes once the rewatch is saved, or stays open to show the error. */}
                    <a
                        ref={watchLink}
                        className={buttonVariants()}
                        // From the start, also when the saved link has a time.
                        href={youtubeUrlAtTimestamp(video.url, 0)}
                        target="_blank"
                        rel="noreferrer"
                        aria-disabled={addMutation.isPending}
                        onClick={watchOnYouTube}
                    >
                        <CirclePlay aria-hidden="true" />
                        Rewatch video
                    </a>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
