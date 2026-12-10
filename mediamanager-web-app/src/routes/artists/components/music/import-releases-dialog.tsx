import { useState } from "react";
import { Download } from "lucide-react";
import { AlbumCover } from "@/components/music/album-cover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Field, FieldLabel } from "@/components/ui/field";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useCreateAlbum, useDiscography } from "@/hooks/useAlbums";
import { releaseTypeLabels } from "@/lib/album";
import type { ReleaseDto } from "@/types/types";

type ReleaseRowProps = {
    release: ReleaseDto;
    checked: boolean;
    disabled: boolean;
    onCheckedChange: (checked: boolean) => void;
};

function ReleaseRow({ release, checked, disabled, onCheckedChange }: ReleaseRowProps) {
    const id = `release-${release.browseId}`;

    return (
        <li>
            <Field orientation="horizontal" className="items-center gap-3 py-1.5">
                <Checkbox
                    id={id}
                    checked={checked}
                    // Already saved releases cannot be imported a second time.
                    disabled={disabled || release.imported}
                    onCheckedChange={onCheckedChange}
                />
                <FieldLabel htmlFor={id} className="min-w-0 flex-1 items-center gap-3 font-normal">
                    <AlbumCover coverUrl={release.coverUrl} title={release.title} className="size-10" />
                    <span className="min-w-0 flex-1">
                        <span className="block break-words">{release.title}</span>
                        <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                            <Badge variant="secondary">{releaseTypeLabels[release.type]}</Badge>
                            {release.releaseYear !== null && <span>{release.releaseYear}</span>}
                            {release.imported && <Badge variant="outline">Imported</Badge>}
                        </span>
                    </span>
                </FieldLabel>
            </Field>
        </li>
    );
}

type ReleaseSectionProps = {
    title: string;
    releases: ReleaseDto[];
    selected: Set<string>;
    disabled: boolean;
    onToggle: (browseId: string, checked: boolean) => void;
};

function ReleaseSection({ title, releases, selected, disabled, onToggle }: ReleaseSectionProps) {
    if (releases.length === 0) {
        return null;
    }

    return (
        <section className="space-y-1">
            <h3 className="text-lg font-semibold">{title}</h3>
            <ul aria-label={title} className="divide-y">
                {releases.map((release) => (
                    <ReleaseRow
                        key={release.browseId}
                        release={release}
                        checked={selected.has(release.browseId)}
                        disabled={disabled}
                        onCheckedChange={(checked) => onToggle(release.browseId, checked)}
                    />
                ))}
            </ul>
        </section>
    );
}

function ReleaseListSkeleton() {
    return (
        <div className="space-y-3" role="status" aria-label="Loading releases">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
        </div>
    );
}

type ImportReleasesDialogProps = {
    artistId: number;
    artistName: string;
};

/**
 * Imports releases from the artist's YouTube Music discography.
 * Imported albums start as "To-Listen" on the Music page, already assigned to the artist.
 */
export function ImportReleasesDialog({ artistId, artistName }: ImportReleasesDialogProps) {
    const [open, setOpen] = useState(false);
    const [selected, setSelected] = useState<Set<string>>(() => new Set());
    // Progress text while importing, e.g. "Importing 2 of 3…".
    const [progress, setProgress] = useState<string | null>(null);
    const [failures, setFailures] = useState<string[]>([]);
    const discography = useDiscography(artistId, open);
    const createMutation = useCreateAlbum();
    const isImporting = progress !== null;

    function openDialog(nextOpen: boolean) {
        // Closing in the middle would hide which releases failed.
        if (isImporting) {
            return;
        }
        setOpen(nextOpen);
        if (nextOpen) {
            setSelected(new Set());
            setFailures([]);
        }
    }

    function toggleRelease(browseId: string, checked: boolean) {
        const next = new Set(selected);
        if (checked) {
            next.add(browseId);
        } else {
            next.delete(browseId);
        }
        setSelected(next);
    }

    async function importSelected() {
        const releases = (discography.data ?? []).filter((release) => selected.has(release.browseId));
        const failedMessages: string[] = [];
        const failedIds = new Set<string>();

        // One after another: every import asks YouTube Music for the full album.
        for (const [index, release] of releases.entries()) {
            setProgress(`Importing ${index + 1} of ${releases.length}…`);
            try {
                await createMutation.mutateAsync({ browseId: release.browseId, artistId });
            } catch (error) {
                const message = error instanceof Error ? error.message : "Unknown error";
                failedMessages.push(`${release.title}: ${message}`);
                failedIds.add(release.browseId);
            }
        }

        setProgress(null);
        if (failedIds.size === 0) {
            setOpen(false);
            return;
        }
        // Keep the dialog open with only the failed releases selected, so they can be tried again.
        setFailures(failedMessages);
        setSelected(failedIds);
    }

    const releases = discography.data ?? [];
    const albums = releases.filter((release) => release.type === "album");
    const singlesAndEps = releases.filter((release) => release.type !== "album");

    let content;
    if (discography.isPending) {
        content = <ReleaseListSkeleton />;
    } else if (discography.isError) {
        content = <p role="alert" className="text-sm text-destructive">{discography.error.message}</p>;
    } else if (releases.length === 0) {
        content = <p className="text-sm text-muted-foreground">YouTube Music has no releases for {artistName}.</p>;
    } else {
        content = (
            <div className="grid gap-4">
                <ReleaseSection
                    title="Albums"
                    releases={albums}
                    selected={selected}
                    disabled={isImporting}
                    onToggle={toggleRelease}
                />
                <ReleaseSection
                    title="Singles & EPs"
                    releases={singlesAndEps}
                    selected={selected}
                    disabled={isImporting}
                    onToggle={toggleRelease}
                />
            </div>
        );
    }

    let importLabel = "Import";
    if (selected.size > 0) {
        importLabel = `Import (${selected.size})`;
    }
    if (progress) {
        importLabel = progress;
    }

    return (
        <Dialog open={open} onOpenChange={openDialog}>
            <DialogTrigger
                render={
                    <Button size="sm">
                        <Download aria-hidden="true" />
                        Import releases
                    </Button>
                }
            />
            {/* Same scroll layout as "Edit album": long discographies scroll, the buttons stay visible. */}
            <DialogContent className="h-[min(90dvh,48rem)] max-h-[calc(100dvh-2rem)] grid-rows-[minmax(0,1fr)] overflow-hidden sm:max-w-4xl">
                <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-0">
                    <DialogHeader className="pb-4">
                        <DialogTitle>Import releases</DialogTitle>
                        <DialogDescription>
                            Imported releases are added to To-Listen.
                        </DialogDescription>
                    </DialogHeader>

                    {/* The scroll area clips overflow, so the content gets room for the focus ring. -ml-1 keeps it aligned with the header. */}
                    <ScrollArea className="-ml-1 min-h-0">
                        <div className="grid gap-4 py-1 pr-3 pl-1">
                            {content}
                            {failures.length > 0 && (
                                <div role="alert" className="space-y-1 text-sm text-destructive">
                                    <p>These releases could not be imported:</p>
                                    <ul className="list-disc pl-5">
                                        {failures.map((failure) => <li key={failure} className="break-words">{failure}</li>)}
                                    </ul>
                                </div>
                            )}
                        </div>
                    </ScrollArea>

                    <DialogFooter className="mt-4 flex-row justify-end">
                        <DialogClose
                            disabled={isImporting}
                            render={<Button type="button" variant="outline">Cancel</Button>}
                        />
                        <Button type="button" disabled={selected.size === 0 || isImporting} onClick={importSelected}>
                            {importLabel}
                        </Button>
                    </DialogFooter>
                </div>
            </DialogContent>
        </Dialog>
    );
}
