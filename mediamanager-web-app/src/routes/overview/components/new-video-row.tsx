import { Plus, X } from "lucide-react";
import { cn } from "cn";
import { AlreadyAddedError } from "@/api/api-error";
import type { NewVideoDto } from "@/api/new-videos";
import { MetaLine } from "@/components/common/meta-line";
import { roundedRowClassName } from "@/components/common/rounded-rows";
import { UndoIconButton } from "@/components/common/undo-icon-button";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { useDismissNewVideo, useRestoreNewVideo } from "@/hooks/useNewVideos";
import { useCreateVideo } from "@/hooks/useVideos";
import { formatAge } from "@/lib/format-date";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";
import { VideoThumbnail } from "@/routes/artists/components/videos/video-thumbnail";

/** What the user did with a video since the page was opened. */
export type Decision = "added" | "dismissed";

type NewVideoRowProps = {
    video: NewVideoDto;
    /** When the list was loaded, in milliseconds; the age is counted up to then. */
    fetchedAt: number;
    /** Null while the user has not decided. */
    decision: Decision | null;
    onDecisionChange: (video: NewVideoDto, decision: Decision | null) => void;
};

/**
 * One new video: a click opens it on YouTube, plus puts it into To-Watch, X takes it out for good.
 * The row stays after either, so the next one does not slide under the mouse, where a double click
 * would hit it.
 */
export function NewVideoRow({ video, fetchedAt, decision, onDecisionChange }: NewVideoRowProps) {
    const addMutation = useCreateVideo();
    const dismissMutation = useDismissNewVideo();
    const restoreMutation = useRestoreNewVideo();

    function add() {
        dismissMutation.reset();
        // At once, not when it is saved: the reloaded list no longer has the video, and the row would go.
        onDecisionChange(video, "added");
        addMutation.mutate({ url: video.url }, {
            onError: (error) => {
                // Saved in the meantime, e.g. by the extension: it is where the user wants it.
                if (!(error instanceof AlreadyAddedError)) {
                    onDecisionChange(video, null);
                }
            },
        });
    }

    function dismiss() {
        addMutation.reset();
        restoreMutation.reset();
        onDecisionChange(video, "dismissed");
        dismissMutation.mutate(video.youtubeVideoId, {
            onError: () => onDecisionChange(video, null),
        });
    }

    function undo() {
        // Not `disabled`: the button has the focus, which would get lost while the video is dismissed.
        if (dismissMutation.isPending || restoreMutation.isPending) {
            return;
        }
        restoreMutation.mutate(video.youtubeVideoId, {
            onSuccess: () => onDecisionChange(video, null),
        });
    }

    let decisionText: string | null = null;
    if (decision === "dismissed") {
        decisionText = "Dismissed";
    } else if (decision === "added") {
        decisionText = addMutation.isPending ? "Adding…" : "In To-Watch";
    }

    // Adding failed only when the row is open again (see add).
    const addError = decision === null ? addMutation.error : null;
    const error = addError ?? dismissMutation.error ?? restoreMutation.error;

    return (
        <li className={cn(roundedRowClassName, "p-2 transition-colors hover:bg-muted/50")}>
            {/* On the smallest phones the buttons wrap below the text (min-w-64). */}
            <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
                <a
                    href={video.url}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(
                        "flex min-w-64 flex-1 items-center gap-3 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                        decision && "opacity-50",
                    )}
                >
                    <VideoThumbnail url={video.thumbnailUrl} title={video.title} className="w-24 sm:w-32" />
                    <span className="min-w-0 flex-1">
                        <span className={cn("block font-semibold leading-snug break-words", decision === "dismissed" && "line-through")}>
                            {video.title}
                        </span>
                        {/* Both share one grid cell: the info line keeps its room, or a shorter or longer
                            text would move the rows below. */}
                        <span className="mt-1 grid">
                            <span className={cn("col-start-1 row-start-1", decisionText && "invisible")}>
                                <MetaLine
                                    items={[
                                        video.durationSeconds !== null && formatYouTubeTimestamp(video.durationSeconds),
                                        formatAge(new Date(video.publishedAt), new Date(fetchedAt)),
                                        video.channelName,
                                    ]}
                                />
                            </span>
                            {decisionText && (
                                <span className="col-start-1 row-start-1"><MetaLine items={[decisionText]} /></span>
                            )}
                        </span>
                    </span>
                </a>
                <div className="flex shrink-0 gap-2">
                    {decision === "dismissed" ? (
                        <UndoIconButton label={`Undo dismissing ${video.title}`} title="Undo" autoFocus onClick={undo} />
                    ) : (
                        <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            aria-label={`Add ${video.title} to To-Watch`}
                            title="Add to To-Watch"
                            disabled={decision !== null}
                            onClick={add}
                        >
                            <Plus aria-hidden="true" />
                        </Button>
                    )}
                    {/* Stays in its place, disabled, so a double click does not hit "Undo". */}
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground"
                        aria-label={`Dismiss ${video.title}`}
                        title="Dismiss"
                        disabled={decision !== null}
                        onClick={dismiss}
                    >
                        <X aria-hidden="true" />
                    </Button>
                </div>
            </div>
            <FieldError className="mt-2">{error?.message}</FieldError>
        </li>
    );
}
