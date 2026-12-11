import { useEffect, useRef, useState, type ReactNode } from "react";
import { Play, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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
import type { LinkDetailsInput, LinkRowProps } from "@/types/types";
import { DialogVideoDetails } from "@/pages/dialog-video-details";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";
import { getHighQualityThumbnailUrl } from "@/lib/youtube-thumbnail";
import { cn } from "cn";
import { SubtitlePill } from "@/components/common/subtitle-pill";
import { CopyLinkButton } from "@/components/common/copy-link-button";
import { SubtitleMenu } from "@/components/common/subtitle-menu";
import { TimestampButton } from "@/components/common/timestamp-button";
import { playerControlClassName } from "@/components/common/player-control";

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

export function LinkCardSkeleton() {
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

type LinkStatus = LinkRowProps["link"]["status"];

function StatusSelect({
    linkId,
    status,
    disabled,
    onChange,
    className,
}: {
    linkId: number;
    status: LinkStatus;
    disabled: boolean;
    onChange: (status: LinkStatus) => void;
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
                id={`quick-status-${linkId}`}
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

type Link = LinkRowProps["link"];

// The API always expects the full details, so changes are applied on top of the current ones.
function detailsWith(link: Link, changes: Partial<LinkDetailsInput>): LinkDetailsInput {
    return {
        description: link.description,
        publishedAt: link.publishedAt,
        rating: link.rating,
        status: link.status,
        artistId: link.artistId,
        isCollaboration: link.isCollaboration,
        memberIds: link.members.map((member) => member.id),
        keywords: link.keywords,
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
            {/* Centered in the space above the controls bar (about 64px high), not in the whole
                thumbnail: on small phones the bar would otherwise cover the lower half of the circle. */}
            <span
                data-testid="play-icon-area"
                className="absolute inset-x-0 top-0 bottom-16 flex items-center justify-center"
            >
                <span
                    className={cn(
                        "flex size-14 items-center justify-center rounded-full bg-background/80 text-foreground shadow-sm transition",
                        "group-hover/play:scale-110 group-hover/play:bg-youtube",
                    )}
                >
                    <Play className="size-7 fill-current" />
                </span>
            </span>
        </button>
    );
}

type WatchPosition = Pick<LinkRowProps["link"], "positionSeconds" | "durationSeconds">;

function formatWatchPosition({ positionSeconds, durationSeconds }: WatchPosition) {
    const position = formatYouTubeTimestamp(positionSeconds ?? 0);
    if (durationSeconds === null) return position;

    return `${position} / ${formatYouTubeTimestamp(durationSeconds)}`;
}

/**
 * Watch position on the thumbnail. Phones leave out the duration, so the controls still fit into
 * one row on a 320px screen; the timeline above shows the progress anyway.
 */
function ThumbnailWatchPosition({ link }: { link: WatchPosition }) {
    const position = formatYouTubeTimestamp(link.positionSeconds ?? 0);
    if (link.durationSeconds === null) return position;

    return (
        <>
            {position}
            <span className="hidden sm:inline">
                {" / "}{formatYouTubeTimestamp(link.durationSeconds)}
            </span>
        </>
    );
}

function getWatchProgressPercent({ positionSeconds, durationSeconds }: WatchPosition) {
    if (!durationSeconds) return null;

    const percent = ((positionSeconds ?? 0) / durationSeconds) * 100;
    // A saved position can be later than the duration (e.g. typo), so keep the bar inside 0–100.
    return Math.min(100, Math.max(0, percent));
}

function WatchTimeline({ link }: { link: WatchPosition }) {
    const percent = getWatchProgressPercent(link);
    if (percent === null) return null;

    return (
        <Progress
            value={percent}
            aria-label="Watch progress"
            // Progress does not forward classes to its track/indicator, so style them via data-slot.
            className={cn(
                // Hovering and clicking the timeline belong to the play button underneath.
                // No bottom padding: the hover area has to end exactly at the bar's lower edge.
                "pointer-events-none gap-0 px-3 pt-1.5",
                "[&_[data-slot=progress-track]]:bg-foreground/30",
                // Grows upwards with a transform, so the bar's lower edge and the row below do not move.
                "[&_[data-slot=progress-track]]:origin-bottom [&_[data-slot=progress-track]]:transition-transform",
                "group-has-[[data-slot=play-thumbnail]:hover]/thumbnail:[&_[data-slot=progress-track]]:scale-y-200",
                "[&_[data-slot=progress-indicator]]:rounded-full [&_[data-slot=progress-indicator]]:bg-youtube",
            )}
        />
    );
}

/** Bottom bar like in the YouTube player: timeline on top, controls below, on a dark gradient. */
function ThumbnailControls({ timeline, children }: { timeline: ReactNode; children: ReactNode }) {
    return (
        <div
            data-testid="link-card-actions"
            // The gradient and the timeline let the mouse through to the play button underneath.
            // Only the controls row catches it, so everything above the row opens the dialog.
            className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-background/90 to-transparent pt-10"
        >
            {timeline}
            {/* The padding belongs to the row, so the whole strip below the timeline, edge to edge, is not part of the play area. */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 p-2 px-3">{children}</div>
        </div>
    );
}

export function LinkCard({
    link,
    fetchedAt,
    isDeleting,
    isRefreshing,
    refreshError,
    isSavingDetails,
    detailsError,
    onDelete,
    onRefresh,
    onSaveDetails,
}: LinkRowProps) {
    const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
    const durationRefreshAttemptedForId = useRef<number | null>(null);
    const title = link.title?.trim() || null;
    // The backend sends the remaining cooldown at fetch time. Turning it into a fixed point in
    // time keeps the countdown correct when the card remounts with cached data (e.g. tab switch).
    const refreshAvailableAt = fetchedAt + link.refreshRemainingMs;
    const channelUrl = link.channelId
        ? `https://www.youtube.com/channel/${encodeURIComponent(link.channelId)}`
        : null;

    useEffect(() => {
        if (
            link.status !== "watching"
            || link.durationSeconds !== null
            || durationRefreshAttemptedForId.current === link.id
        ) {
            return;
        }

        durationRefreshAttemptedForId.current = link.id;
        if (!isRefreshing) onRefresh();
    }, [isRefreshing, link.durationSeconds, link.id, link.status, onRefresh]);

    function changeStatus(status: LinkStatus) {
        // Watched videos need artist, rating, and description, so ask for them first.
        if (status === "watched") {
            setDetailsDialogOpen(true);
            return;
        }

        onSaveDetails(detailsWith(link, { status }), () => undefined);
    }

    // The same controls appear in the card row (no thumbnail) and on the thumbnail,
    // where they get the player look.
    function renderStatusSelect(className?: string) {
        return (
            <StatusSelect
                linkId={link.id}
                status={link.status}
                disabled={isSavingDetails}
                onChange={changeStatus}
                className={className}
            />
        );
    }

    function renderLinkActions(onThumbnail: boolean) {
        return (
            <>
                <CopyLinkButton
                    url={link.url}
                    title={title}
                    className={onThumbnail ? cn(playerControlClassName, "w-10") : undefined}
                />
                <SubtitlePill
                    key={`${link.id}-${refreshAvailableAt}`}
                    englishSubtitles={link.englishSubtitles}
                    subtitleCheckFailed={link.subtitleCheckFailed}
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
                key={`${link.id}-${refreshAvailableAt}`}
                url={link.url}
                englishSubtitles={link.englishSubtitles}
                subtitleCheckFailed={link.subtitleCheckFailed}
                isRefreshing={isRefreshing}
                refreshAvailableAt={refreshAvailableAt}
                onRefresh={onRefresh}
                className={cn(playerControlClassName, "w-10")}
            />
        );
    }

    return (
        <Card data-testid={`link-card-${link.id}`} className="gap-0 overflow-hidden py-0">
            <DialogOpenYouTubeLink
                url={link.url}
                dialogTitle="Continue watching on YouTube?"
                dialogDescription={link.channelName
                    ? `You are about to leave Mediamanager and open ${link.channelName} on YouTube.`
                    : undefined}
                timestampInput={link.status === "watching" ? {
                    positionSeconds: link.positionSeconds,
                    durationSeconds: link.durationSeconds,
                    isSaving: isSavingDetails,
                    error: detailsError,
                    onSave: (positionSeconds, onSuccess) => onSaveDetails(
                        detailsWith(link, { positionSeconds }),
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
                                        {channelUrl && link.channelName ? (
                                            <button
                                                type="button"
                                                className="cursor-pointer text-muted-foreground hover:underline"
                                                onClick={() => openDialog({
                                                    url: channelUrl,
                                                })}
                                            >
                                                {link.channelName}
                                            </button>
                                        ) : (
                                            <span className="text-muted-foreground">
                                                {link.channelName || "Channel unavailable"}
                                            </span>
                                        )}{" - "}
                                        <span className="font-semibold">
                                            {title || "Video title unavailable"}
                                        </span>
                                    </p>
                                    <DeleteLinkButton isDeleting={isDeleting} onDelete={onDelete} />
                                </div>
                                {/* Without a thumbnail there is no overlay, so the actions get their own row. */}
                                {!link.thumbnailUrl && (
                                    <div data-testid="link-card-actions" className="flex flex-wrap items-center gap-2">
                                        {renderStatusSelect()}
                                        {link.status === "watching" && (
                                            <TimestampButton
                                                time={formatWatchPosition(link)}
                                                label="Continue watching from saved time"
                                                title="Continue watching from saved time"
                                                onClick={() => openDialog({ withTimestamp: true })}
                                            />
                                        )}
                                        <div className="ml-auto flex items-center gap-2">
                                            {renderLinkActions(false)}
                                        </div>
                                    </div>
                                )}
                            </div>
                            {refreshError && (
                                <p role="alert" className="text-sm text-destructive">
                                    {refreshError}
                                </p>
                            )}
                            {!title && (
                                <p className="truncate text-xs text-muted-foreground">{link.url}</p>
                            )}
                        </div>

                        {link.thumbnailUrl && (
                            <div data-testid="link-card-thumbnail" className="group/thumbnail relative mx-3 mb-3 overflow-hidden rounded-xl">
                                {/* Only videos in progress have a position to continue from. */}
                                {link.status === "watching" ? (
                                    <PlayableThumbnail
                                        title={title ?? "video"}
                                        onPlay={() => openDialog({ withTimestamp: true })}
                                    >
                                        <HighQualityThumbnail
                                            key={link.thumbnailUrl}
                                            url={link.thumbnailUrl}
                                            title={title ?? "Video title unavailable"}
                                        />
                                    </PlayableThumbnail>
                                ) : (
                                    <HighQualityThumbnail
                                        key={link.thumbnailUrl}
                                        url={link.thumbnailUrl}
                                        title={title ?? "Video title unavailable"}
                                    />
                                )}
                                <ThumbnailControls
                                    timeline={link.status === "watching" && <WatchTimeline link={link} />}
                                >
                                    {renderStatusSelect(
                                        // The select sets its height per size with `data-[size=sm]:`, so only that prefix replaces it.
                                        cn(playerControlClassName, "data-[size=sm]:h-10"),
                                    )}
                                    {link.status === "watching" && (
                                        <span
                                            title="Saved watch position"
                                            className={cn(
                                                playerControlClassName,
                                                // Boxed like the controls next to it, so the background has a shape.
                                                "flex items-center rounded-lg border px-2.5 text-xs font-medium text-foreground tabular-nums",
                                            )}
                                        >
                                            <ThumbnailWatchPosition link={link} />
                                        </span>
                                    )}
                                    {/* Phones get one combined button, otherwise the controls would wrap into a second row. */}
                                    <div className="ml-auto hidden items-center gap-2 sm:flex">
                                        {renderLinkActions(true)}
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
                    link={link}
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

function DeleteLinkButton({ isDeleting, onDelete }: { isDeleting: boolean; onDelete: () => void }) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            {/* Icon only: it sits next to the title, where a text label would steal space on phones. */}
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="-mt-1 -mr-1 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                aria-label="Delete link"
                title="Delete link"
                disabled={isDeleting}
                onClick={() => setOpen(true)}
            >
                <Trash2 className="size-4" />
            </Button>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Delete this link?</DialogTitle>
                    <DialogDescription>
                        This action cannot be undone. The link will be removed from your list.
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
                        Delete link
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
