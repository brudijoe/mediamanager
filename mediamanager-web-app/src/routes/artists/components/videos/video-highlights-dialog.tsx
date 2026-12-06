import { useState } from "react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { CirclePlay, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { VideoHighlightDialog } from "./video-highlight-dialog";
import { DeleteVideoHighlightButton } from "./delete-video-highlight-button";
import type { LinkDto, HighlightInput } from "@/types/types";

interface VideoHighlightsDialogProps {
    link: LinkDto;
    saveHighlightPendingLinkId?: number;
    saveHighlightPendingId?: number;
    saveHighlightErrorLinkId?: number;
    saveHighlightErrorId?: number;
    saveHighlightError?: string;
    deleteHighlightPendingLinkId?: number;
    deleteHighlightPendingId?: number;
    deleteHighlightErrorLinkId?: number;
    deleteHighlightErrorId?: number;
    deleteHighlightError?: string;
    onSaveHighlight: (
        linkId: number,
        highlightId: number | undefined,
        input: HighlightInput,
        onSuccess: () => void,
    ) => void;
    onDeleteHighlight: (linkId: number, highlightId: number, onSuccess: () => void) => void;
}

export function VideoHighlightsDialog({
    link,
    saveHighlightPendingLinkId,
    saveHighlightPendingId,
    saveHighlightErrorLinkId,
    saveHighlightErrorId,
    saveHighlightError,
    deleteHighlightPendingLinkId,
    deleteHighlightPendingId,
    deleteHighlightErrorLinkId,
    deleteHighlightErrorId,
    deleteHighlightError,
    onSaveHighlight,
    onDeleteHighlight,
}: VideoHighlightsDialogProps) {
    const [open, setOpen] = useState(false);
    const highlights = link.highlights ?? [];

    return (
        <>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`View highlights for ${link.title || "video"}`}
                title={`View highlights (${highlights.length})`}
                onClick={() => setOpen(true)}
            >
                <Sparkles aria-hidden="true" className="h-4 w-4" />
            </Button>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-4xl">
                    <DialogHeader>
                        <DialogTitle>Highlights for {link.title || "Video"}</DialogTitle>
                    </DialogHeader>

                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <p className="text-sm text-muted-foreground">
                                {highlights.length}/{100} highlights
                            </p>
                            <VideoHighlightDialog
                                link={link}
                                disabled={highlights.length >= 100}
                                isPending={saveHighlightPendingLinkId === link.id
                                    && saveHighlightPendingId === undefined}
                                error={saveHighlightErrorLinkId === link.id
                                    && saveHighlightErrorId === undefined
                                    ? saveHighlightError
                                    : undefined}
                                onSave={onSaveHighlight}
                            />
                        </div>

                        {highlights.length > 0 ? (
                            <div className="border rounded-lg overflow-hidden">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Description</TableHead>
                                            <TableHead>Members</TableHead>
                                            <TableHead>Keywords</TableHead>
                                            <TableHead>Timestamp</TableHead>
                                            <TableHead className="text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {highlights
                                            .slice()
                                            .sort((first, second) =>
                                                first.positionSeconds - second.positionSeconds,
                                            )
                                            .map((highlight) => {
                                                const isSaving = saveHighlightPendingLinkId === link.id
                                                    && saveHighlightPendingId === highlight.id;
                                                const saveError = saveHighlightErrorLinkId === link.id
                                                    && saveHighlightErrorId === highlight.id
                                                    ? saveHighlightError
                                                    : undefined;
                                                const isDeleting = deleteHighlightPendingLinkId === link.id
                                                    && deleteHighlightPendingId === highlight.id;
                                                const deleteError = deleteHighlightErrorLinkId === link.id
                                                    && deleteHighlightErrorId === highlight.id
                                                    ? deleteHighlightError
                                                    : undefined;

                                                return (
                                                    <TableRow key={highlight.id}>
                                                        <TableCell>
                                                            {highlight.description}
                                                        </TableCell>
                                                        <TableCell>
                                                            {highlight.members.length > 0
                                                                ? highlight.members.map((member) => member.name).join(", ")
                                                                : "—"}
                                                        </TableCell>
                                                        <TableCell>
                                                            {highlight.keywords.length > 0 ? (
                                                                <div className="flex flex-wrap gap-1">
                                                                    {highlight.keywords.map((keyword) => (
                                                                        <Badge key={keyword} variant="secondary">
                                                                            {keyword}
                                                                        </Badge>
                                                                    ))}
                                                                </div>
                                                            ) : (
                                                                "—"
                                                            )}
                                                        </TableCell>
                                                        <TableCell>
                                                            {formatYouTubeTimestamp(highlight.positionSeconds)}
                                                        </TableCell>
                                                        <TableCell className="text-right">
                                                            <div className="flex items-center justify-end gap-1">
                                                                <DialogOpenYouTubeLink
                                                                    url={link.url}
                                                                    timestampInput={{
                                                                        positionSeconds: highlight.positionSeconds,
                                                                        isSaving,
                                                                        error: saveError ?? null,
                                                                        onSave: (positionSeconds, onSuccess) => onSaveHighlight(
                                                                            link.id,
                                                                            highlight.id,
                                                                            {
                                                                                description: highlight.description,
                                                                                positionSeconds,
                                                                                memberIds: highlight.members.map((member) => member.id),
                                                                                keywords: highlight.keywords,
                                                                            },
                                                                            onSuccess,
                                                                        ),
                                                                    }}
                                                                >
                                                                    {(openDialog) => (
                                                                        <Button
                                                                            type="button"
                                                                            variant="ghost"
                                                                            size="icon-sm"
                                                                            aria-label={`Play ${highlight.description}`}
                                                                            title="Play on YouTube"
                                                                            onClick={() => openDialog({ withTimestamp: true })}
                                                                        >
                                                                            <CirclePlay aria-hidden="true" className="h-4 w-4" />
                                                                        </Button>
                                                                    )}
                                                                </DialogOpenYouTubeLink>
                                                                <VideoHighlightDialog
                                                                    link={link}
                                                                    highlight={highlight}
                                                                    isPending={isSaving}
                                                                    error={saveError}
                                                                    onSave={onSaveHighlight}
                                                                />
                                                                <DeleteVideoHighlightButton
                                                                    highlight={highlight}
                                                                    isPending={isDeleting}
                                                                    error={deleteError}
                                                                    onDelete={(onSuccess) => onDeleteHighlight(
                                                                        link.id,
                                                                        highlight.id,
                                                                        onSuccess,
                                                                    )}
                                                                />
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">No highlights saved for this video.</p>
                        )}
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
