import { useState, type ReactElement } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDeleteAlbum, useDeleteTrack, useUpdateAlbum } from "@/hooks/useAlbums";
import { albumStatusLabels, releaseTypeLabels } from "@/lib/album";
import { formatTrackDuration } from "@/lib/format-duration";
import type { AlbumDto, AlbumStatus, AlbumTrackDto, AlbumUpdateInput, ReleaseType } from "@/types/types";

const statusItems: Array<{ label: string; value: AlbumStatus }> = [
    { label: albumStatusLabels["to-listen"], value: "to-listen" },
    { label: albumStatusLabels.listening, value: "listening" },
    { label: albumStatusLabels.listened, value: "listened" },
];

const typeItems: Array<{ label: string; value: ReleaseType }> = [
    { label: releaseTypeLabels.album, value: "album" },
    { label: releaseTypeLabels.ep, value: "ep" },
    { label: releaseTypeLabels.single, value: "single" },
];

/** One song with a delete button that asks once before deleting. */
function EditableTrack({ albumId, track }: { albumId: number; track: AlbumTrackDto }) {
    const [confirming, setConfirming] = useState(false);
    const deleteMutation = useDeleteTrack();

    return (
        <li className="py-1.5">
            <div className="flex items-center gap-2 sm:gap-3">
                <span className="w-5 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                    {track.position}
                </span>
                <span className="min-w-0 flex-1 break-words text-sm">{track.title}</span>
                <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                    {formatTrackDuration(track.durationSeconds)}
                </span>
                {!confirming && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        aria-label={`Delete ${track.title}`}
                        title="Delete song"
                        onClick={() => setConfirming(true)}
                    >
                        <Trash2 />
                    </Button>
                )}
            </div>
            {confirming && (
                <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
                    <span className="mr-auto text-sm">Delete this song?</span>
                    <Button type="button" variant="outline" size="sm" onClick={() => setConfirming(false)}>
                        Keep song
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate({ albumId, trackId: track.id })}
                    >
                        Delete song
                    </Button>
                </div>
            )}
            {deleteMutation.isError && (
                <p role="alert" className="mt-1 text-sm text-destructive">{deleteMutation.error.message}</p>
            )}
        </li>
    );
}

function DeleteAlbumSection({ album, onDeleted }: { album: Pick<AlbumDto, "id" | "title">; onDeleted: () => void }) {
    const [confirming, setConfirming] = useState(false);
    const deleteMutation = useDeleteAlbum();

    if (!confirming) {
        return (
            <Button
                type="button"
                variant="ghost"
                size="sm"
                className="justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setConfirming(true)}
            >
                <Trash2 aria-hidden="true" />
                Delete album
            </Button>
        );
    }

    return (
        <div className="space-y-2 rounded-lg border border-destructive/40 p-3">
            <p className="text-sm">{album.title} and the ratings of its songs will be removed.</p>
            <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setConfirming(false)}>
                    Keep album
                </Button>
                <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(album.id, { onSuccess: onDeleted })}
                >
                    Delete album
                </Button>
            </div>
            {deleteMutation.isError && (
                <p role="alert" className="text-sm text-destructive">{deleteMutation.error.message}</p>
            )}
        </div>
    );
}

type EditAlbumDialogProps = {
    album: AlbumDto;
    trigger: ReactElement;
    /** Called with the saved album, e.g. to fix the URL when the year changed. */
    onSaved?: (album: AlbumDto) => void;
    onDeleted: () => void;
};

export function EditAlbumDialog({ album, trigger, onSaved, onDeleted }: EditAlbumDialogProps) {
    const [open, setOpen] = useState(false);
    const [status, setStatus] = useState<AlbumStatus>(album.status);
    const [type, setType] = useState<ReleaseType>(album.type);
    const [releaseDate, setReleaseDate] = useState(album.releaseDate ?? "");
    const updateMutation = useUpdateAlbum();

    function openDialog(nextOpen: boolean) {
        setOpen(nextOpen);
        if (nextOpen) {
            // Start from the saved values, not from an earlier cancelled edit.
            setStatus(album.status);
            setType(album.type);
            setReleaseDate(album.releaseDate ?? "");
            updateMutation.reset();
        }
    }

    function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
        event.preventDefault();

        // Only send what changed.
        const changes: AlbumUpdateInput = {};
        if (status !== album.status) changes.status = status;
        if (type !== album.type) changes.type = type;
        const savedReleaseDate = album.releaseDate ?? "";
        if (releaseDate !== savedReleaseDate) changes.releaseDate = releaseDate || null;

        if (Object.keys(changes).length === 0) {
            setOpen(false);
            return;
        }

        updateMutation.mutate({ id: album.id, changes }, {
            onSuccess: (savedAlbum) => {
                setOpen(false);
                onSaved?.(savedAlbum);
            },
        });
    }

    return (
        <Dialog open={open} onOpenChange={openDialog}>
            <DialogTrigger render={trigger} />
            {/* Same layout as the video details dialog: long albums scroll, Save stays visible. */}
            <DialogContent className="h-[min(90dvh,48rem)] max-h-[calc(100dvh-2rem)] grid-rows-[minmax(0,1fr)] overflow-hidden sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-0">
                    <DialogHeader className="pb-4">
                        <DialogTitle>Edit album</DialogTitle>
                        <DialogDescription>{album.title}</DialogDescription>
                    </DialogHeader>

                    {/* The scroll area clips overflow, so the content gets room for the focus ring. -ml-1 keeps it aligned with the header. */}
                    <ScrollArea className="-ml-1 min-h-0">
                        <div className="grid gap-4 py-1 pr-3 pl-1">
                            <div className="grid gap-4 sm:grid-cols-3">
                                <Field>
                                    <FieldLabel htmlFor="album-status">Status</FieldLabel>
                                    <Select
                                        items={statusItems}
                                        value={status}
                                        onValueChange={(value) => {
                                            const selected = statusItems.find((item) => item.value === value);
                                            if (selected) setStatus(selected.value);
                                        }}
                                    >
                                        <SelectTrigger id="album-status" className="h-10 w-full">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent alignItemWithTrigger={false}>
                                            {statusItems.map((item) => (
                                                <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </Field>
                                <Field>
                                    <FieldLabel htmlFor="album-type">Type</FieldLabel>
                                    <Select
                                        items={typeItems}
                                        value={type}
                                        onValueChange={(value) => {
                                            const selected = typeItems.find((item) => item.value === value);
                                            if (selected) setType(selected.value);
                                        }}
                                    >
                                        <SelectTrigger id="album-type" className="h-10 w-full">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent alignItemWithTrigger={false}>
                                            {typeItems.map((item) => (
                                                <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </Field>
                                <Field>
                                    <FieldLabel htmlFor="album-release-date">Release date</FieldLabel>
                                    <Input
                                        id="album-release-date"
                                        type="date"
                                        className="h-10"
                                        value={releaseDate}
                                        onChange={(event) => setReleaseDate(event.target.value)}
                                    />
                                    {!album.releaseDate && (
                                        <FieldDescription>YouTube only provided the year {album.releaseYear}.</FieldDescription>
                                    )}
                                </Field>
                            </div>

                            <section className="space-y-1">
                                <h3 className="text-lg font-semibold">Songs</h3>
                                <ol aria-label="Songs to edit" className="divide-y">
                                    {album.tracks.map((track) => (
                                        <EditableTrack key={track.id} albumId={album.id} track={track} />
                                    ))}
                                </ol>
                            </section>

                            <DeleteAlbumSection album={album} onDeleted={onDeleted} />

                            <FieldError>{updateMutation.isError ? updateMutation.error.message : undefined}</FieldError>
                        </div>
                    </ScrollArea>
                    <DialogFooter className="mt-4 flex-row justify-end">
                        <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                        <Button type="submit" disabled={updateMutation.isPending}>
                            {updateMutation.isPending ? "Saving…" : "Save album"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
