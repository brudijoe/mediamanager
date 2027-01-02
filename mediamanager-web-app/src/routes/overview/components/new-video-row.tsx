import { useRef } from "react";
import { Link } from "react-router";
import { cn } from "cn";
import type { NewVideoDto } from "@/api/new-videos";
import { MetaLine } from "@/components/common/meta-line";
import { roundedRowClassName } from "@/components/common/rounded-rows";
import { SubtitlePill } from "@/components/common/subtitle-pill";
import { UndoIconButton } from "@/components/common/undo-icon-button";
import { WrappingBadge } from "@/components/common/wrapping-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { useRefreshNewVideo } from "@/hooks/useNewVideos";
import { formatAge } from "@/lib/format-date";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";
import { VideoThumbnail } from "@/routes/artists/components/videos/video-thumbnail";
import type { Decision } from "../use-decisions";
import { STATUSES, useSortVideo } from "../use-sort-video";
import { HideSeriesDialog } from "./hide-series-dialog";
import { VideoAge } from "./video-age";

type NewVideoRowProps = {
    video: NewVideoDto;
    /** When the list was loaded, in milliseconds: the age and the countdown of the subtitle check go by it. */
    fetchedAt: number;
    /** URL of the channel's page with its rules. Left out on that page itself, which already names the channel. */
    channelPath?: string;
    /** Why the rules hide the video. A hidden one needs no "Dismiss". */
    hiddenReason?: string;
    /** Null while the user has not decided. */
    decision: Decision | null;
    onDecisionChange: (decision: Decision | null) => void;
};

/**
 * A new video as a row like those of an artist's videos, with its controls at the right, on phones below.
 * Nothing here opens the video: the Overview only sorts, watching starts on the Videos page, which knows
 * the status and the position.
 */
export function NewVideoRow({ video, fetchedAt, channelPath, hiddenReason, decision, onDecisionChange }: NewVideoRowProps) {
    const row = useRef<HTMLLIElement>(null);
    const refreshMutation = useRefreshNewVideo();
    const { add, dismiss, undoDismiss, decisionText, error } = useSortVideo({ video, decision, onDecisionChange: changeDecision });
    const refreshAvailableAt = fetchedAt + video.refreshRemainingMs;
    const isDecided = decision !== null;
    const isDismissed = decision === "dismissed";
    const isSeriesHidden = decision === "series-hidden";
    // Nothing to say about a video that needs none, e.g. an English one.
    const showsSubtitles = video.subtitlesNeeded || video.englishSubtitles === true;

    const publishedAt = new Date(video.publishedAt);
    const now = new Date(fetchedAt);
    // A hidden video does not wait for a decision, so its age is not urgent.
    const age = hiddenReason === undefined ? <VideoAge publishedAt={publishedAt} now={now} /> : formatAge(publishedAt, now);

    function changeDecision(nextDecision: Decision | null) {
        if (isDismissed) {
            // "Undo" and "Hide series…" go away with the focus. The row takes it, where Enter does nothing.
            row.current?.focus();
        }
        onDecisionChange(nextDecision);
    }

    const channelBadge = channelPath && <WrappingBadge variant="outline" render={<Link to={channelPath} />}>{video.channelName}</WrappingBadge>;

    return (
        <li ref={row} tabIndex={-1} className={cn(roundedRowClassName, "p-2 outline-none transition-colors hover:bg-muted/50")}>
            <div className="flex flex-col gap-x-3 gap-y-1 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                    <VideoThumbnail url={video.thumbnailUrl} title={video.title} className={cn("w-20", isDecided && "opacity-50")} />
                    <div className="min-w-0 flex-1">
                        <p className={cn("font-semibold leading-snug [overflow-wrap:anywhere]", isDecided && "opacity-50", (isDismissed || isSeriesHidden) && "line-through")}>
                            {video.title}
                        </p>
                        {/* Both share one grid cell: the info line keeps its room, so the row keeps its height. */}
                        <div className="mt-1 grid grid-cols-1">
                            {/* Without the transition of the subtitle button, which would let it shine through for a moment. */}
                            <div className={cn("col-start-1 row-start-1", decisionText && "invisible **:transition-none")}>
                                <MetaLine
                                    items={[
                                        hiddenReason && <WrappingBadge variant="secondary">{hiddenReason}</WrappingBadge>,
                                        showsSubtitles && (
                                            <SubtitlePill
                                                key={refreshAvailableAt}
                                                englishSubtitles={video.englishSubtitles}
                                                subtitleCheckFailed={video.subtitleCheckFailed}
                                                subtitlesNeeded={video.subtitlesNeeded}
                                                isRefreshing={refreshMutation.isPending}
                                                refreshAvailableAt={refreshAvailableAt}
                                                onRefresh={() => refreshMutation.mutate(video.youtubeVideoId)}
                                                inLine
                                            />
                                        ),
                                        video.durationSeconds !== null && formatYouTubeTimestamp(video.durationSeconds),
                                        age,
                                        channelBadge,
                                    ]}
                                />
                            </div>
                            {decisionText && (
                                <div className="col-start-1 row-start-1 flex flex-wrap items-center gap-1">
                                    <Badge variant="secondary">{decisionText}</Badge>
                                    {/* No "Undo": the video is among the hidden ones of its channel now, whose page also has the rule. */}
                                    {isSeriesHidden && channelBadge}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                    {/* Both share one grid cell: "Undo" is beside the clicked "Dismiss", which stays in its place. */}
                    <div className="grid items-center justify-items-end">
                        {/* Without the buttons' transition, which would let them shine through for a moment. */}
                        <div className={cn("col-start-1 row-start-1 flex gap-2", isDismissed && "invisible *:transition-none")}>
                            {STATUSES.map(({ status, label }) => (
                                <Button
                                    key={status}
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    aria-label={`Add ${video.title} to ${label}`}
                                    title={`Add to ${label}`}
                                    disabled={isDecided}
                                    onClick={() => add(status)}
                                >
                                    {label}
                                </Button>
                            ))}
                        </div>
                        {isDismissed && (
                            <div className="col-start-1 row-start-1 flex items-center gap-2">
                                <HideSeriesDialog video={video} onHidden={() => changeDecision("series-hidden")} />
                                <UndoIconButton label={`Undo dismissing ${video.title}`} title="Undo" autoFocus onClick={undoDismiss} />
                            </div>
                        )}
                    </div>
                    {hiddenReason === undefined && (
                        // It stays in its place, disabled, so a double click does not hit "Undo".
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground"
                            aria-label={`Dismiss ${video.title}`}
                            disabled={isDecided}
                            onClick={dismiss}
                        >
                            Dismiss
                        </Button>
                    )}
                </div>
            </div>
            <FieldError className="mt-1">{error?.message ?? refreshMutation.error?.message}</FieldError>
        </li>
    );
}
