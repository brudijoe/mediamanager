import { useEffect, useRef, useState, type ReactNode } from "react";
import { CirclePlay, Play, Trash2 } from "lucide-react";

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
import { DialogVideoPlayer } from "@/routes/videos/components/dialog-video-player";
import { getYouTubeVideoId } from "@/lib/youtube-video-id";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";
import { cn } from "cn";
import { SubtitlePill } from "@/components/common/subtitle-pill";
import { CopyLinkButton } from "@/components/common/copy-link-button";

const statusItems = [
    { label: "To-Watch", value: "to-watch" },
    { label: "Watching", value: "watching" },
    { label: "Watched", value: "watched" },
] as const;

function HighQualityThumbnail({ url, title }: { url: string; title: string }) {
    const highQualityUrl = url.replace(/\/hqdefault\.jpg(?=([?#]|$))/, "/maxresdefault.jpg");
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
}: {
    linkId: number;
    status: LinkStatus;
    disabled: boolean;
    onChange: (status: LinkStatus) => void;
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
            <SelectTrigger id={`quick-status-${linkId}`} size="sm" aria-label="Change status">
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
            className="group relative block w-full cursor-pointer outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
            onClick={onPlay}
        >
            {children}
            <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-background/80 text-foreground shadow-sm transition-transform group-hover:scale-110">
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

function getWatchProgressPercent({ positionSeconds, durationSeconds }: WatchPosition) {
    if (!durationSeconds) return null;

    const percent = ((positionSeconds ?? 0) / durationSeconds) * 100;
    // A saved position can be later than the duration (e.g. typo), so keep the bar inside 0–100.
    return Math.min(100, Math.max(0, percent));
}

function WatchProgressBar({ link }: { link: WatchPosition }) {
    const percent = getWatchProgressPercent(link);
    if (percent === null) return null;

    return (
        <Progress
            value={percent}
            aria-label="Watch progress"
            // Progress does not forward classes to its track/indicator, so style them via data-slot.
            className={cn(
                "pointer-events-none absolute inset-x-0 bottom-0 gap-0",
                "[&_[data-slot=progress-track]]:rounded-none [&_[data-slot=progress-track]]:bg-background/60",
                "[&_[data-slot=progress-indicator]]:bg-youtube",
            )}
        />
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
    const [playerOpen, setPlayerOpen] = useState(false);
    const durationRefreshAttemptedForId = useRef<number | null>(null);
    const title = link.title?.trim() || null;
    // The backend sends the remaining cooldown at fetch time. Turning it into a fixed point in
    // time keeps the countdown correct when the card remounts with cached data (e.g. tab switch).
    const refreshAvailableAt = fetchedAt + link.refreshRemainingMs;
    const channelUrl = link.channelId
        ? `https://www.youtube.com/channel/${encodeURIComponent(link.channelId)}`
        : null;
    const videoId = getYouTubeVideoId(link.url);
    // Only videos in progress play here, because only those have a position to remember.
    // Videos whose uploader blocks embedding open on YouTube instead (null = not checked yet).
    const canPlay = link.status === "watching"
        && videoId !== null
        && link.playableInEmbed !== false;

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

    return (
        <Card data-testid={`link-card-${link.id}`} className="gap-0 overflow-hidden py-0">
            <div className="space-y-2 p-3">
                <div className="space-y-2">
                    <DialogOpenYouTubeLink
                        url={link.url}
                        dialogTitle="Continue watching on YouTube?"
                        dialogDescription={link.channelName
                            ? `You are about to leave Mediamanager and open ${link.channelName} on YouTube.`
                            : undefined}
                        timestampInput={link.status === "watching" ? {
                            positionSeconds: link.positionSeconds,
                            isSaving: isSavingDetails,
                            error: detailsError,
                            onSave: (positionSeconds, onSuccess) => onSaveDetails(
                                detailsWith(link, { positionSeconds }),
                                onSuccess,
                            ),
                        } : undefined}
                    >
                        {(openDialog) => (
                            <div className="space-y-2">
                                <div className="flex items-start gap-2">
                                    <p className="line-clamp-2 min-w-0 flex-1 [overflow-wrap:anywhere] text-sm leading-snug">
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
                                <div data-testid="link-card-actions" className="flex flex-wrap items-center gap-2">
                                    <StatusSelect
                                        linkId={link.id}
                                        status={link.status}
                                        disabled={isSavingDetails}
                                        onChange={changeStatus}
                                    />
                                    {link.status === "watching" && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="tabular-nums"
                                            aria-label="Continue watching from timestamp"
                                            title="Continue watching from timestamp"
                                            onClick={() => openDialog({ withTimestamp: true })}
                                        >
                                            <CirclePlay className="size-4" />
                                            <span>{formatWatchPosition(link)}</span>
                                        </Button>
                                    )}
                                    <div className="ml-auto flex items-center gap-2">
                                        <CopyLinkButton url={link.url} title={title} />
                                        <SubtitlePill
                                            key={`${link.id}-${refreshAvailableAt}`}
                                            englishSubtitles={link.englishSubtitles}
                                            subtitleCheckFailed={link.subtitleCheckFailed}
                                            isRefreshing={isRefreshing}
                                            refreshAvailableAt={refreshAvailableAt}
                                            onRefresh={onRefresh}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </DialogOpenYouTubeLink>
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
                <div className="relative mx-3 mb-3 overflow-hidden rounded-xl">
                    {canPlay ? (
                        <PlayableThumbnail
                            title={title ?? "video"}
                            onPlay={() => setPlayerOpen(true)}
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
                    {link.status === "watching" && <WatchProgressBar link={link} />}
                </div>
            )}

            {playerOpen && videoId !== null && (
                <DialogVideoPlayer
                    url={link.url}
                    videoId={videoId}
                    title={title ?? "Video title unavailable"}
                    positionSeconds={link.positionSeconds}
                    saveError={detailsError}
                    onOpenChange={setPlayerOpen}
                    onSavePosition={(positionSeconds) => onSaveDetails(
                        detailsWith(link, { positionSeconds }),
                        () => undefined,
                    )}
                    onEnded={() => {
                        // A finished video is ready to be marked as watched.
                        setPlayerOpen(false);
                        setDetailsDialogOpen(true);
                    }}
                />
            )}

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
