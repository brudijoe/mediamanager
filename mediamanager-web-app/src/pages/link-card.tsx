import { useState } from "react";
import { Captions, CircleAlert, CircleCheck, CircleX, LoaderCircle, RefreshCw, Trash2 } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import type { LinkRowProps } from "@/types/types";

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
                className="text-emerald-600"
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
                className="text-amber-600"
            >
                <CircleAlert className="size-4" />
            </span>
        );
    }

    return <span role="img" aria-label="Subtitle status not checked yet" title="Subtitle status not checked yet">-</span>;
}

export function LinkCard({
    link,
    isDeleting,
    isRefreshing,
    refreshError,
    onDelete,
    onRefresh,
}: LinkRowProps) {
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [openLinkDialogOpen, setOpenLinkDialogOpen] = useState(false);
    const title = link.title?.trim() || null;

    return (
        <Card data-testid={`link-card-${link.id}`} className="gap-0 overflow-hidden py-0">
            <div className="space-y-2 p-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Captions aria-hidden="true" className="size-4 shrink-0" />
                    <span>Subtitles</span>
                    <SubtitleIndicator
                        englishSubtitles={link.englishSubtitles}
                        subtitleCheckFailed={link.subtitleCheckFailed}
                        isRefreshing={isRefreshing}
                    />
                </div>
                <p className={`truncate text-sm font-medium ${link.channelName ? "" : "text-muted-foreground"}`}>
                    {link.channelName || "Channel unavailable"}
                </p>
                <Dialog open={openLinkDialogOpen} onOpenChange={setOpenLinkDialogOpen}>
                    <a
                        href={link.url}
                        className="block [overflow-wrap:anywhere] font-semibold leading-snug hover:underline"
                        onClick={(event) => {
                            event.preventDefault();
                            setOpenLinkDialogOpen(true);
                        }}
                    >
                        {title || "Video title unavailable"}
                    </a>
                    {!title && (
                        <p className="truncate text-xs text-muted-foreground">{link.url}</p>
                    )}
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Open this link on YouTube?</DialogTitle>
                            <DialogDescription>
                                You are about to leave Mediamanager and open this video on YouTube.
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
                            <a
                                className={buttonVariants()}
                                href={link.url}
                                target="_blank"
                                rel="noreferrer"
                                onClick={() => setOpenLinkDialogOpen(false)}
                            >
                                Continue to YouTube
                            </a>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
                <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{link.artistName ?? "Artist not set"}</p>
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
            </div>

            {link.thumbnailUrl && (
                <div className="mx-3 overflow-hidden rounded-xl">
                    <HighQualityThumbnail
                        key={link.thumbnailUrl}
                        url={link.thumbnailUrl}
                        title={title ?? "Video title unavailable"}
                    />
                </div>
            )}

            <div className="flex flex-col items-start gap-1 p-3">
                <Button
                    variant="ghost"
                    size="sm"
                    className="justify-start"
                    aria-label="Refresh video info"
                    title="Refresh metadata and subtitle status"
                    disabled={isRefreshing}
                    onClick={onRefresh}
                >
                    <RefreshCw className={`size-4 ${isRefreshing ? "animate-spin" : ""}`} />
                    {isRefreshing ? "Refreshing…" : "Refresh info"}
                </Button>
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
