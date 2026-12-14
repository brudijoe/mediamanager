import { useEffect, useRef, useState, type ReactNode } from "react";
import { Play, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import type { VideoDetailsInput, VideoRowProps } from "@/types/types";
import { DialogVideoDetails } from "@/pages/dialog-video-details";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { formatYouTubeTimestamp, youtubeUrlAtTimestamp } from "@/lib/youtube-timestamp";
import { getHighQualityThumbnailUrl } from "@/lib/youtube-thumbnail";
import { cn } from "cn";
import { SubtitlePill } from "@/components/common/subtitle-pill";
import { CopyLinkButton } from "@/components/common/copy-link-button";
import { SubtitleMenu } from "@/components/common/subtitle-menu";
import { TimestampButton } from "@/components/common/timestamp-button";
import { playerControlClassName } from "@/components/common/player-control";
import { FieldError } from "@/components/ui/field";
import { WatchTimeline } from "@/routes/videos/components/watch-timeline";

const statusItems = [
    { label: "To-Watch", value: "to-watch" },
    { label: "Watching", value: "watching" },
    { label: "Watched", value: "watched" },
] as const;

function HighQualityThumbnail({ url, title }: { url: string; title: string }) {
    const highQualityUrl = getHighQualityThumbnailUrl(url);
    const [src, setSrc] = useState(highQualityUrl);

    if (!src) return null;

    return (
        <img
            src={src}
            alt={`Thumbnail for ${title}`}
            loading="lazy"
            decoding="async"
            className="aspect-video w-full object-cover"
            onError={() => setSrc((currentSrc) => currentSrc === url ? "" : url)}
        />
    );
}

export function VideoCardSkeleton() {
    return (
        <Card className="gap-0 overflow-hidden py-0" aria-hidden="true">
            <div className="space-y-2 p-3">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-5 w-2/3" />
            </div>
            <div className="mx-3 mb-3 overflow-hidden rounded-xl">
                <Skeleton className="aspect-video w-full" />
            </div>
        </Card>
    );
}

type VideoStatus = VideoRowProps["video"]["status"];

function StatusSelect({
    videoId,
    status,
    disabled,
    onChange,
    className,
}: {
    videoId: number;
    status: VideoStatus;
    disabled: boolean;
    onChange: (status: VideoStatus) => void;
    className?: string;
}) {
    return (
        <Select
            items={statusItems}
            value={status}
            disabled={disabled}
            onValueChange={(value) => {
                const selectedStatus = statusItems.find((item) => item.value === value);
                if (selectedStatus) onChange(selectedStatus.value);
            }}
        >
            {/* No visible label: the selected value ("Watching") already explains the control. */}
            <SelectTrigger
                id={`quick-status-${videoId}`}
                size="sm"
                aria-label="Change status"
                className={className}
            >
                <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                    <SelectLabel>Status</SelectLabel>
                    {statusItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                            {item.label}
                        </SelectItem>
                    ))}
                </SelectGroup>
            </SelectContent>
        </Select>
    );
}

type Video = VideoRowProps["video"];

// The API always expects the full details, so changes are applied on top of the current ones.
function detailsWith(video: Video, changes: Partial<VideoDetailsInput>): VideoDetailsInput {
    return {
        description: video.description,
        publishedAt: video.publishedAt,
        rating: video.rating,
        status: video.status,
        artistId: video.artistId,
        isCollaboration: video.isCollaboration,
        memberIds: video.members.map((member) => member.id),
        keywords: video.keywords,
        ...changes,
    };
}

function PlayableThumbnail({ title, onPlay, children }: {
    title: string;
    onPlay: () => void;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            aria-label={`Play ${title}`}
            data-slot="play-thumbnail"
            className="group/play relative block w-full cursor-pointer outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
            onClick={onPlay}
        >
            {children}
            {/* Centered in the space above the controls bar (about 48px high: 28px controls, padding
                and timeline), not in the whole thumbnail: on small phones the bar would otherwise
                cover the lower half of the circle. */}
            <span
                data-testid="play-icon-area"
                className="absolute inset-x-0 top-0 bottom-12 flex items-center justify-center"
            >
                <span
                    className={cn(
                        "flex size-14 items-center justify-center rounded-full bg-background/80 text-foreground shadow-sm transition",
                        "group-hover/play:scale-110 group-hover/play:bg-youtube",
                    )}
                >
                    <Play className="size-6 fill-current" />
                </span>
            </span>
        </button>
    );
}

type WatchPosition = Pick<VideoRowProps["video"], "positionSeconds" | "durationSeconds">;

function formatWatchPosition({ positionSeconds, durationSeconds }: WatchPosition) {
    const position = formatYouTubeTimestamp(positionSeconds ?? 0);
    if (durationSeconds === null) return position;

    return `${position} / ${formatYouTubeTimestamp(durationSeconds)}`;
}

/**
 * Watch position on the thumbnail. Phones leave out the duration, so the controls still fit into
 * one row on a 320px screen; the timeline above shows the progress anyway.
 */
function ThumbnailWatchPosition({ video }: { video: WatchPosition }) {
    const position = formatYouTubeTimestamp(video.positionSeconds ?? 0);
    if (video.durationSeconds === null) return position;

    return (
        <>
            {position}
            <span className="hidden sm:inline">
                {" / "}{formatYouTubeTimestamp(video.durationSeconds)}
            </span>
        </>
    );
}

/** Bottom bar like in the YouTube player: timeline on top, controls below, on a dark gradient. */
function ThumbnailControls({ timeline, children }: { timeline: ReactNode; children: ReactNode }) {
    return (
        <div
            data-testid="video-card-actions"
            // The gradient lets the mouse through to the play button underneath. Only the timeline
            // and the controls row catch it, so they keep their own hover and clicks.
            className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-background/90 to-transparent pt-10"
        >
            {timeline}
            {/* The padding belongs to the row, so the whole strip below the timeline, edge to edge, is not part of the play area. */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 p-2 px-3">{children}</div>
        </div>
    );
}

export function VideoCard({
    video,
    fetchedAt,
    isDeleting,
    isRefreshing,
    refreshError,
    isSavingDetails,
    detailsError,
    onDelete,
    onRefresh,
    onSaveDetails,
}: VideoRowProps) {
    const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
    const durationRefreshAttemptedForId = useRef<number | null>(null);
    const title = video.title?.trim() || null;
    // The backend sends the remaining cooldown at fetch time. Turning it into a fixed point in
    // time keeps the countdown correct when the card remounts with cached data (e.g. tab switch).
    const refreshAvailableAt = fetchedAt + video.refreshRemainingMs;
    const channelUrl = video.channelId
        ? `https://www.youtube.com/channel/${encodeURIComponent(video.channelId)}`
        : null;

    useEffect(() => {
        if (
            video.status !== "watching"
            || video.durationSeconds !== null
            || durationRefreshAttemptedForId.current === video.id
        ) {
            return;
        }

        durationRefreshAttemptedForId.current = video.id;
        if (!isRefreshing) onRefresh();
    }, [isRefreshing, video.durationSeconds, video.id, video.status, onRefresh]);

    function changeStatus(status: VideoStatus) {
        // Watched videos need artist, rating, and description, so ask for them first.
        if (status === "watched") {
            setDetailsDialogOpen(true);
            return;
        }

        onSaveDetails(detailsWith(video, { status }), () => undefined);
    }

    // The same controls appear in the card row (no thumbnail) and on the thumbnail,
    // where they get the player look.
    function renderStatusSelect(className?: string) {
        return (
            <StatusSelect
                videoId={video.id}
                status={video.status}
                disabled={isSavingDetails}
                onChange={changeStatus}
                className={className}
            />
        );
    }

    function renderVideoActions(onThumbnail: boolean) {
        return (
            <>
                <CopyLinkButton
                    url={video.url}
                    title={title}
                    className={onThumbnail ? playerControlClassName : undefined}
                />
                <SubtitlePill
                    key={`${video.id}-${refreshAvailableAt}`}
                    englishSubtitles={video.englishSubtitles}
                    subtitleCheckFailed={video.subtitleCheckFailed}
                    isRefreshing={isRefreshing}
                    refreshAvailableAt={refreshAvailableAt}
                    onRefresh={onRefresh}
                    className={onThumbnail ? playerControlClassName : undefined}
                />
            </>
        );
    }

    // On phones copy link and subtitle status share one button, so the controls fit into one row.
    function renderSubtitleMenu() {
        return (
            <SubtitleMenu
                key={`${video.id}-${refreshAvailableAt}`}
                url={video.url}
                englishSubtitles={video.englishSubtitles}
                subtitleCheckFailed={video.subtitleCheckFailed}
                isRefreshing={isRefreshing}
                refreshAvailableAt={refreshAvailableAt}
                onRefresh={onRefresh}
                className={playerControlClassName}
            />
        );
    }

    return (
        <Card data-testid={`video-card-${video.id}`} className="gap-0 overflow-hidden py-0">
            <DialogOpenYouTubeLink
                url={video.url}
                dialogTitle="Continue watching on YouTube?"
                dialogDescription={video.channelName
                    ? `You are about to leave Mediamanager and open ${video.channelName} on YouTube.`
                    : undefined}
                timestampInput={video.status === "watching" ? {
                    positionSeconds: video.positionSeconds,
                    durationSeconds: video.durationSeconds,
                    isSaving: isSavingDetails,
                    error: detailsError,
                    onSave: (positionSeconds, onSuccess) => onSaveDetails(
                        detailsWith(video, { positionSeconds }),
                        onSuccess,
                    ),
                } : undefined}
            >
                {(openDialog) => (
                    <>
                        <div className="space-y-2 p-3">
                            <div className="space-y-2">
                                <div className="flex items-start gap-2">
                                    <p className="line-clamp-3 min-w-0 flex-1 [overflow-wrap:anywhere] text-sm leading-snug">
                                        {channelUrl && video.channelName ? (
                                            <button
                                                type="button"
                                                className="cursor-pointer text-muted-foreground hover:underline"
                                                onClick={() => openDialog({
                                                    url: channelUrl,
                                                })}
                                            >
                                                {video.channelName}
                                            </button>
                                        ) : (
                                            <span className="text-muted-foreground">
                                                {video.channelName || "Channel unavailable"}
                                            </span>
                                        )}{" - "}
                                        <span className="font-semibold">
                                            {title || "Video title unavailable"}
                                        </span>
                                    </p>
                                    <DeleteVideoButton isDeleting={isDeleting} onDelete={onDelete} />
                                </div>
                                {/* Without a thumbnail there is no overlay, so the actions get their own row. */}
                                {!video.thumbnailUrl && (
                                    <div data-testid="video-card-actions" className="flex flex-wrap items-center gap-2">
                                        {renderStatusSelect()}
                                        {video.status === "watching" && (
                                            <TimestampButton
                                                time={formatWatchPosition(video)}
                                                label="Continue watching from saved time"
                                                title="Continue watching from saved time"
                                                onClick={() => openDialog({ withTimestamp: true })}
                                            />
                                        )}
                                        <div className="ml-auto flex items-center gap-2">
                                            {renderVideoActions(false)}
                                        </div>
                                    </div>
                                )}
                            </div>
                            {refreshError && (
                                <FieldError>
                                    {refreshError}
                                </FieldError>
                            )}
                            {!title && (
                                <p className="truncate text-xs text-muted-foreground">{video.url}</p>
                            )}
                        </div>

                        {video.thumbnailUrl && (
                            <div data-testid="video-card-thumbnail" className="relative mx-3 mb-3 overflow-hidden rounded-xl">
                                {/* Only videos in progress have a position to continue from. */}
                                {video.status === "watching" ? (
                                    <PlayableThumbnail
                                        title={title ?? "video"}
                                        onPlay={() => openDialog({
                                            url: youtubeUrlAtTimestamp(video.url, video.positionSeconds ?? 0),
                                            title: "Continue watching on YouTube?",
                                            description: `You are about to leave Mediamanager and continue this video at ${formatYouTubeTimestamp(video.positionSeconds ?? 0)} on YouTube.`,
                                        })}
                                    >
                                        <HighQualityThumbnail
                                            key={video.thumbnailUrl}
                                            url={video.thumbnailUrl}
                                            title={title ?? "Video title unavailable"}
                                        />
                                    </PlayableThumbnail>
                                ) : (
                                    <HighQualityThumbnail
                                        key={video.thumbnailUrl}
                                        url={video.thumbnailUrl}
                                        title={title ?? "Video title unavailable"}
                                    />
                                )}
                                <ThumbnailControls
                                    timeline={video.status === "watching" && video.durationSeconds ? (
                                        <WatchTimeline
                                            positionSeconds={video.positionSeconds ?? 0}
                                            durationSeconds={video.durationSeconds}
                                            onSelect={(seconds) => openDialog({
                                                url: youtubeUrlAtTimestamp(video.url, seconds),
                                                title: "Watch on YouTube?",
                                                description: `You are about to leave Mediamanager and open this video at ${formatYouTubeTimestamp(seconds)} on YouTube.`,
                                            })}
                                        />
                                    ) : null}
                                >
                                    {renderStatusSelect(playerControlClassName)}
                                    {video.status === "watching" && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            aria-label={`Change saved watch position (${formatWatchPosition(video)})`}
                                            title="Change saved watch position"
                                            className={cn(playerControlClassName, "tabular-nums")}
                                            onClick={() => openDialog({ withTimestamp: true, savePositionOnly: true })}
                                        >
                                            <ThumbnailWatchPosition video={video} />
                                        </Button>
                                    )}
                                    {/* Phones get one combined button, otherwise the controls would wrap into a second row. */}
                                    <div className="ml-auto hidden items-center gap-2 sm:flex">
                                        {renderVideoActions(true)}
                                    </div>
                                    <div className="ml-auto sm:hidden">
                                        {renderSubtitleMenu()}
                                    </div>
                                </ThumbnailControls>
                            </div>
                        )}
                    </>
                )}
            </DialogOpenYouTubeLink>

            {detailsDialogOpen && (
                <DialogVideoDetails
                    video={video}
                    open
                    onOpenChange={setDetailsDialogOpen}
                    isPending={isSavingDetails}
                    error={detailsError ?? undefined}
                    initialStatus="watched"
                    onSave={onSaveDetails}
                />
            )}
        </Card>
    );
}

function DeleteVideoButton({ isDeleting, onDelete }: { isDeleting: boolean; onDelete: () => void }) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            {/* Icon only: it sits next to the title, where a text label would steal space on phones. */}
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="-mt-1 -mr-1 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                aria-label="Delete video"
                title="Delete video"
                disabled={isDeleting}
                onClick={() => setOpen(true)}
            >
                <Trash2 aria-hidden="true" />
            </Button>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Delete this video?</DialogTitle>
                    <DialogDescription>
                        This action cannot be undone. The video will be removed from your list.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <DialogClose
                        render={
                            <Button type="button" variant="outline">
                                Cancel
                            </Button>
                        }
                    />
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={isDeleting}
                        onClick={() => {
                            onDelete();
                            setOpen(false);
                        }}
                    >
                        Delete video
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
