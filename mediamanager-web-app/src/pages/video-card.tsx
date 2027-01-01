import { useEffect, useRef, useState, type ReactNode } from "react";
import { Play } from "lucide-react";
import { youtubeChannelUrl } from "@/lib/youtube-channel-url";
import { videoCardElementId } from "@/lib/card-element-id";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import type { VideoDetailsInput, VideoDto, VideoRowProps } from "@/types/types";
import { ArchiveVideoDialog } from "@/pages/archive-video-dialog";
import { DialogVideoDetails } from "@/pages/dialog-video-details";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { detailsWith } from "@/lib/video-details";
import { formatYouTubeTimestamp, youtubeUrlAtTimestamp } from "@/lib/youtube-timestamp";
import { cn } from "cn";
import { SubtitlePill } from "@/components/common/subtitle-pill";
import { CopyLinkButton } from "@/components/common/copy-link-button";
import { SubtitleMenu } from "@/components/common/subtitle-menu";
import { TimestampButton } from "@/components/common/timestamp-button";
import { playerControlClassName } from "@/components/common/player-control";
import { DeleteIconButton } from "@/components/common/delete-icon-button";
import { FieldError } from "@/components/ui/field";
import { VideoThumbnail } from "@/routes/artists/components/videos/video-thumbnail";
import { WatchTimeline } from "@/routes/videos/components/watch-timeline";

const statusItems = [
    { label: "To-Watch", value: "to-watch" },
    { label: "Watching", value: "watching" },
    { label: "Watched", value: "watched" },
] as const;

// Seen, but nothing special: needs no artist (ADR 0034).
const archivedItem = { label: "Archived", value: "archived" } as const;

/** An artist's card in Watching or To-Watch while it loads: the name and one video. */
export function VideoCardSkeleton() {
    return (
        <Card className="gap-0 overflow-hidden py-0" aria-hidden="true">
            <Skeleton className="mx-4 mt-4 h-6 w-24" />
            <div className="mx-4 mt-3 overflow-hidden rounded-md">
                <Skeleton className="aspect-video w-full" />
            </div>
            <div className="space-y-2 p-4 pt-3">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-5 w-2/3" />
            </div>
        </Card>
    );
}

type VideoStatus = VideoDto["status"];

/** What the status select changes; archiving can also set the rating. */
export type VideoStatusChange = Pick<VideoDetailsInput, "status"> & Partial<Pick<VideoDetailsInput, "rating" | "skipped">>;

export function VideoStatusSelect({
    video,
    disabled,
    onChange,
    className,
}: {
    video: VideoDto;
    disabled: boolean;
    onChange: (change: VideoStatusChange) => void;
    className?: string;
}) {
    const [archiveOpen, setArchiveOpen] = useState(false);

    function changeStatus(value: VideoStatus | null) {
        // Archived videos leave the lists, so a slip in the menu must not be enough.
        if (value === "archived") {
            setArchiveOpen(true);
            return;
        }
        if (value) onChange({ status: value });
    }

    return (
        <>
            <Select
                items={[...statusItems, archivedItem]}
                value={video.status}
                disabled={disabled}
                onValueChange={changeStatus}
            >
                {/* No visible label: the selected value ("Watching") already explains the control. */}
                <SelectTrigger
                    id={`quick-status-${video.id}`}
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
                    {/* Set apart, because the video disappears from the lists. */}
                    <SelectSeparator />
                    <SelectGroup>
                        <SelectItem value={archivedItem.value}>{archivedItem.label}</SelectItem>
                    </SelectGroup>
                </SelectContent>
            </Select>
            {/* Only mounted while open, so every opening starts from the saved rating. */}
            {archiveOpen && (
                <ArchiveVideoDialog
                    video={video}
                    onClose={() => setArchiveOpen(false)}
                    onConfirm={(rating) => onChange({ status: "archived", ...rating })}
                />
            )}
        </>
    );
}

export function PlayableThumbnail({ title, onPlay, twoControlRowsOnPhones = false, children }: {
    title: string;
    onPlay: () => void;
    /** The Watching card's controls need a second row on small phones (320px), so the circle moves up on all phones. */
    twoControlRowsOnPhones?: boolean;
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
                and timeline; about 84px with a second row), not in the whole thumbnail: on small
                phones the bar would otherwise cover the lower half of the circle. */}
            <span
                data-testid="play-icon-area"
                className={cn(
                    "absolute inset-x-0 top-0 flex items-center justify-center",
                    twoControlRowsOnPhones ? "bottom-21 sm:bottom-12" : "bottom-12",
                )}
            >
                {/* Smaller on phones: in the card of an artist, a 320px screen leaves less room above the timeline. */}
                <span
                    className={cn(
                        "flex size-12 sm:size-14 items-center justify-center rounded-full bg-background/80 text-foreground shadow-sm transition",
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
export function ThumbnailControls({ timeline, children }: { timeline: ReactNode; children: ReactNode }) {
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

/** A video being watched. It has no frame of its own: it stands in the card of its artist. */
export function VideoCard({
    video,
    fetchedAt,
    isDeleting,
    deleteError,
    isRefreshing,
    refreshError,
    isSavingDetails,
    detailsError,
    onOpenDelete,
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
        ? youtubeChannelUrl(video.channelId)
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

    function changeStatus(change: VideoStatusChange) {
        // Watched videos need an artist, so ask for them first.
        if (change.status === "watched") {
            setDetailsDialogOpen(true);
            return;
        }

        onSaveDetails(detailsWith(video, change), () => undefined);
    }

    // The same controls appear in the card row (no thumbnail) and on the thumbnail,
    // where they get the player look.
    function renderStatusSelect(className?: string) {
        return (
            <VideoStatusSelect
                video={video}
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
                    subtitlesNeeded={video.subtitlesNeeded}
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
                subtitlesNeeded={video.subtitlesNeeded}
                isRefreshing={isRefreshing}
                refreshAvailableAt={refreshAvailableAt}
                onRefresh={onRefresh}
                className={playerControlClassName}
            />
        );
    }

    return (
        <div id={videoCardElementId(video.id)} tabIndex={-1} data-testid={`video-card-${video.id}`} className="min-w-0 rounded-md p-2">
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
                        {/* Thumbnail first, names below: two Watching cards side by side keep their
                            thumbnails at the same height, however long the titles are. */}
                        {video.thumbnailUrl && (
                            <div data-testid="video-card-thumbnail" className="relative overflow-hidden rounded-md">
                                {/* Only videos in progress have a position to continue from. */}
                                {video.status === "watching" ? (
                                    <PlayableThumbnail
                                        title={title ?? "video"}
                                        twoControlRowsOnPhones
                                        onPlay={() => openDialog({
                                            url: youtubeUrlAtTimestamp(video.url, video.positionSeconds ?? 0),
                                            title: "Continue watching on YouTube?",
                                            description: `You are about to leave Mediamanager and continue this video at ${formatYouTubeTimestamp(video.positionSeconds ?? 0)} on YouTube.`,
                                        })}
                                    >
                                        <VideoThumbnail
                                            key={video.thumbnailUrl}
                                            url={video.thumbnailUrl}
                                            title={title ?? "Video title unavailable"}
                                            highQuality
                                            className="w-full"
                                        />
                                    </PlayableThumbnail>
                                ) : (
                                    <VideoThumbnail
                                        key={video.thumbnailUrl}
                                        url={video.thumbnailUrl}
                                        title={title ?? "Video title unavailable"}
                                        highQuality
                                        className="w-full"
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
                                    {/* One group, so delete stays right of the other actions: if the row is too
                                        narrow (320px), the whole group wraps instead of delete alone.
                                        Delete is last, as far from the status as possible, like on every card. */}
                                    <div className="ml-auto flex items-center gap-2">
                                        {/* Phones get one combined button, otherwise the controls would need even more room. */}
                                        <div className="hidden items-center gap-2 sm:flex">
                                            {renderVideoActions(true)}
                                        </div>
                                        <div className="flex sm:hidden">
                                            {renderSubtitleMenu()}
                                        </div>
                                        <DeleteVideoButton
                                            isDeleting={isDeleting}
                                            error={deleteError}
                                            onOpen={onOpenDelete}
                                            onDelete={onDelete}
                                            onThumbnail
                                        />
                                    </div>
                                </ThumbnailControls>
                            </div>
                        )}
                        <div className="space-y-2 pt-3">
                            <div className="space-y-2">
                                {/* Channel, then the title, like on the other cards. */}
                                <div>
                                    <p className="break-words text-sm text-muted-foreground">
                                        {channelUrl && video.channelName ? (
                                            <button
                                                type="button"
                                                className="cursor-pointer hover:underline"
                                                onClick={() => openDialog({
                                                    url: channelUrl,
                                                })}
                                            >
                                                {video.channelName}
                                            </button>
                                        ) : (
                                            video.channelName || "Channel unavailable"
                                        )}
                                    </p>
                                    <h4 className="font-semibold leading-snug [overflow-wrap:anywhere]">
                                        {title || "Video title unavailable"}
                                    </h4>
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
                                            {/* Delete last, as far from the status as possible, like on every card. */}
                                            <DeleteVideoButton
                                                isDeleting={isDeleting}
                                                error={deleteError}
                                                onOpen={onOpenDelete}
                                                onDelete={onDelete}
                                            />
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
                    saveStatus="watched"
                    onSave={onSaveDetails}
                />
            )}
        </div>
    );
}

export function DeleteVideoButton({ isDeleting, error, onOpen, onDelete, onThumbnail = false }: {
    isDeleting: boolean;
    error: string | null;
    /** Called when the dialog opens, to clear the error of an earlier try. */
    onOpen: () => void;
    /** Resolves once the video is deleted: the dialog stays open until then. */
    onDelete: () => Promise<unknown>;
    /** Outlined on the player background, like the other controls on the thumbnail. */
    onThumbnail?: boolean;
}) {
    return (
        <DeleteIconButton
            onThumbnail={onThumbnail}
            thing="video"
            description="This action cannot be undone. The video will be removed from your list."
            isPending={isDeleting}
            error={error ?? undefined}
            onOpen={onOpen}
            onConfirm={onDelete}
        />
    );
}
