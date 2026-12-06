import { useEffect, useRef, useState } from "react";
import { Captions, CircleAlert, CircleCheck, CirclePlay, CircleX, LoaderCircle, Pencil, Trash2 } from "lucide-react";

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
import { cn } from "@/lib/utils";
import { RefreshButton } from "@/components/common/refresh-button";

const statusLabels: Record<LinkRowProps["link"]["status"], string> = {
    "to-watch": "To-Watch",
    watching: "Watching",
    watched: "Watched",
};
const statusItems = [
    { label: statusLabels["to-watch"], value: "to-watch" },
    { label: statusLabels.watching, value: "watching" },
    { label: statusLabels.watched, value: "watched" },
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
            <div className="mx-3 overflow-hidden rounded-xl">
                <Skeleton className="aspect-video w-full" />
            </div>
        </Card>
    );
}

function SubtitleIndicator({
    englishSubtitles,
    subtitleCheckFailed,
    isRefreshing,
}: Pick<LinkRowProps["link"], "englishSubtitles" | "subtitleCheckFailed"> & {
    isRefreshing: boolean;
}) {
    if (isRefreshing) {
        return (
            <span role="img" aria-label="Checking subtitles" title="Checking subtitles">
                <LoaderCircle className="size-4 animate-spin" />
            </span>
        );
    }

    if (englishSubtitles === true) {
        return (
            <span
                role="img"
                aria-label="English subtitles available"
                title="English subtitles available"
                className="text-success"
            >
                <CircleCheck className="size-4" />
            </span>
        );
    }

    if (englishSubtitles === false) {
        return (
            <span
                role="img"
                aria-label="No English subtitles found"
                title="No English subtitles found"
                className="text-destructive"
            >
                <CircleX className="size-4" />
            </span>
        );
    }

    if (subtitleCheckFailed) {
        return (
            <span
                role="img"
                aria-label="Subtitle check unavailable"
                title="Subtitle check unavailable"
                className="text-warning"
            >
                <CircleAlert className="size-4" />
            </span>
        );
    }

    return <span role="img" aria-label="Subtitle status not checked yet" title="Subtitle status not checked yet">-</span>;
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
                "absolute inset-x-0 bottom-0 gap-0",
                "[&_[data-slot=progress-track]]:rounded-none [&_[data-slot=progress-track]]:bg-background/60",
                "[&_[data-slot=progress-indicator]]:bg-youtube",
            )}
        />
    );
}

export function LinkCard({
    link,
    isDeleting,
    isRefreshing,
    refreshError,
    isSavingDetails,
    detailsError,
    onDelete,
    onRefresh,
    onSaveDetails,
}: LinkRowProps) {
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
    const [detailsDialogStatus, setDetailsDialogStatus] = useState<LinkRowProps["link"]["status"] | undefined>();
    const durationRefreshAttemptedForId = useRef<number | null>(null);
    const title = link.title?.trim() || null;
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
        if (status === "watched") {
            setDetailsDialogStatus("watched");
            setDetailsDialogOpen(true);
            return;
        }

        const details: LinkDetailsInput = {
            description: link.description,
            publishedAt: link.publishedAt,
            rating: link.rating,
            status,
            artistId: link.artistId,
            isCollaboration: link.isCollaboration,
            memberIds: link.members.map((member) => member.id),
            keywords: link.keywords,
        };
        onSaveDetails(details, () => undefined);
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
                            onSave: (positionSeconds, onSuccess) => onSaveDetails({
                                description: link.description,
                                publishedAt: link.publishedAt,
                                rating: link.rating,
                                status: link.status,
                                artistId: link.artistId,
                                isCollaboration: link.isCollaboration,
                                memberIds: link.members.map((member) => member.id),
                                keywords: link.keywords,
                                positionSeconds,
                            }, onSuccess),
                        } : undefined}
                    >
                        {(openDialog) => (
                            <div className="space-y-2">
                                <p className="line-clamp-2 [overflow-wrap:anywhere] text-sm leading-snug">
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
                                    <div className="ml-auto flex items-center gap-1 text-muted-foreground">
                                        <Captions aria-hidden="true" className="size-4 shrink-0" />
                                        <SubtitleIndicator
                                            englishSubtitles={link.englishSubtitles}
                                            subtitleCheckFailed={link.subtitleCheckFailed}
                                            isRefreshing={isRefreshing}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </DialogOpenYouTubeLink>
                </div>
                {!title && (
                    <p className="truncate text-xs text-muted-foreground">{link.url}</p>
                )}
                {link.status === "watched" && (
                    <>
                        <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-medium">{link.artistName}</p>
                            {link.artistGenre && (
                                <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
                                    {link.artistGenre}
                                </span>
                            )}
                            {link.isCollaboration && (
                                <span className="rounded-full border px-2 py-0.5 text-xs">
                                    Crossover / collab
                                </span>
                            )}
                            {link.members.map((member) => (
                                <span key={member.id} className="rounded-full border px-2 py-0.5 text-xs">
                                    {member.name}
                                    {member.artistName && member.artistName !== link.artistName && ` · ${member.artistName}`}
                                </span>
                            ))}
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                            <span>Rating: {link.rating === null ? "Not rated" : `${link.rating}/10`}</span>
                            <span>Status: {statusLabels[link.status]}</span>
                        </div>
                    </>
                )}
                {link.status === "watched" && link.description && (
                    <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                        {link.description}
                    </p>
                )}
            </div>

            {link.thumbnailUrl && (
                <div className="relative mx-3 overflow-hidden rounded-xl">
                    <HighQualityThumbnail
                        key={link.thumbnailUrl}
                        url={link.thumbnailUrl}
                        title={title ?? "Video title unavailable"}
                    />
                    {link.status === "watching" && <WatchProgressBar link={link} />}
                </div>
            )}

            <div className="flex flex-col items-start gap-1 p-3">
                {link.status === "watched" && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="justify-start"
                        aria-label="Edit video details"
                        onClick={() => {
                            setDetailsDialogStatus(undefined);
                            setDetailsDialogOpen(true);
                        }}
                    >
                        <Pencil className="size-4" />
                        Edit details
                    </Button>
                )}
                {detailsDialogOpen && (
                    <DialogVideoDetails
                        link={link}
                        open
                        onOpenChange={setDetailsDialogOpen}
                        isPending={isSavingDetails}
                        error={detailsError ?? undefined}
                        initialStatus={detailsDialogStatus}
                        onSave={onSaveDetails}
                    />
                )}
                {link.englishSubtitles !== true && (
                    <RefreshButton
                        key={`${link.id}-${link.refreshRemainingMs}`}
                        isRefreshing={isRefreshing}
                        refreshRemainingMs={link.refreshRemainingMs}
                        onRefresh={onRefresh}
                    />
                )}
                {refreshError && (
                    <p role="alert" className="px-2 text-sm text-destructive">
                        {refreshError}
                    </p>
                )}
                <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                        aria-label="Delete link"
                        title="Delete link"
                        disabled={isDeleting}
                        onClick={() => setDeleteDialogOpen(true)}
                    >
                        <Trash2 className="size-4" />
                        Delete link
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
                                    setDeleteDialogOpen(false);
                                }}
                            >
                                Delete link
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </Card>
    );
}
